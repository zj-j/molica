import { ref, watch, onMounted, onUnmounted, onActivated, onErrorCaptured } from 'vue'
import { ChartController } from '@/utils/ChartController'
import { calculateMA, calculateMACD, calculateBOLL, calculateKDJ } from '@/utils/indicators'

// Static time axis (09:15-15:00), computed once at module level
const MIN_TIMES = (() => {
    const times = []
    const push = (h, m) => times.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
    for (let m = 15; m <= 25; m++) push(9, m)
    for (let m = 30; m <= 59; m++) push(9, m)
    for (let h = 10; h <= 11; h++) for (let m = 0; m <= 59; m++) { if (h === 11 && m > 30) break; push(h, m) }
    for (let h = 13; h <= 15; h++) for (let m = 0; m <= 59; m++) { if (h === 15 && m > 0) break; push(h, m) }
    return Object.freeze(times)
})()

/**
 * useChartRenderer
 *
 * Encapsulates all chart rendering logic (分时 + K线) extracted from StockTerminal.vue.
 *
 * @param {Object} params
 * @param {import('vue').Ref} params.chartRef        - Template ref for the chart DOM element
 * @param {import('vue').Ref} params.klineData       - K-line / minute data array
 * @param {import('vue').Ref} params.activePeriod    - 'min' | 'day' | 'week'
 * @param {import('vue').Ref} params.chartConfig     - { main: 'MA'|'BOLL'|'NONE', sub: 'VOL'|'MACD'|'KDJ' }
 * @param {import('vue').Ref} params.aiReport        - AI analysis report object
 * @param {import('vue').Ref} params.currentStock    - Current stock object (needs .preClose)
 *
 * @returns {{ chartError: import('vue').Ref, retryChart: Function, triggerForceFullRender: Function }}
 */
export function useChartRenderer({ chartRef, klineData, activePeriod, chartConfig, aiReport, currentStock, t0Signal }) {
    // --- Non-reactive chart state ---
    let chartCtrl = null
    let lastChartMode = null       // tracks last rendered mode to detect structural changes
    let forceFullRender = true     // true = force full ECharts option rebuild
    let renderRAF = null           // requestAnimationFrame id for debounced render
    let lastRenderSig = null       // signature to skip no-op renders

    // 信号标记点缓存：最多保留最近10个，切换股票时清空
    const signalMarkers = []
    let lastSignalAction = null

    // --- Reactive error state ---
    const chartError = ref(null)

    // --- Error Boundary ---
    onErrorCaptured((err, instance, info) => {
        if (info.includes('chart') || err.message?.includes('ECharts')) {
            console.error('[Chart Error Boundary]', err)
            chartError.value = err.message || '图表渲染失败'
            return false // stop propagation
        }
        return true
    })

    // -------------------------------------------------------------------------
    // Lifecycle
    // -------------------------------------------------------------------------
    onMounted(() => {
        if (chartRef.value) {
            try {
                chartCtrl = new ChartController(chartRef.value)
                chartError.value = null
            } catch (e) {
                console.error('Failed to init chart:', e)
                chartError.value = '图表初始化失败: ' + (e.message || '未知错误')
                return
            }
            if (klineData.value?.length > 0) {
                renderChart()
            }
        }
    })

    onUnmounted(() => {
        if (renderRAF) {
            cancelAnimationFrame(renderRAF)
            renderRAF = null
        }
        if (chartCtrl) {
            chartCtrl.dispose()
            chartCtrl = null
        }
    })

    // KeepAlive: 从隐藏恢复时 resize + 重新渲染
    onActivated(() => {
        if (chartCtrl) {
            chartCtrl.resize()
            if (klineData.value?.length > 0) {
                forceFullRender = true
                renderChart()
            }
        }
    })

    // -------------------------------------------------------------------------
    // Watchers — debounced via rAF to merge rapid-fire updates in same frame
    // -------------------------------------------------------------------------
    const scheduleRender = () => {
        if (!chartCtrl) return
        if (renderRAF) return  // already scheduled
        renderRAF = requestAnimationFrame(() => {
            renderRAF = null
            renderChart()
        })
    }

    watch([klineData, t0Signal, aiReport, chartConfig], scheduleRender, { deep: false })

    // -------------------------------------------------------------------------
    // Public API
    // -------------------------------------------------------------------------

    /**
     * Call this when switching stocks so the next render fully rebuilds the chart.
     * Also clears signal markers to avoid showing stale signals on new stock.
     */
    const triggerForceFullRender = () => {
        forceFullRender = true
        lastRenderSig = null
        signalMarkers.length = 0
        lastSignalAction = null
    }

    /**
     * Dispose and reinitialise the ChartController, then re-render.
     * Used by the error fallback UI retry button.
     */
    const retryChart = () => {
        chartError.value = null
        if (chartCtrl) {
            chartCtrl.dispose()
            chartCtrl = null
        }
        try {
            if (chartRef.value) {
                chartCtrl = new ChartController(chartRef.value)
                // Re-render current data if available
                if (klineData.value && klineData.value.length > 0) {
                    forceFullRender = true
                    renderChart()
                }
            }
        } catch (e) {
            chartError.value = '图表重试失败: ' + (e.message || '未知错误')
        }
    }

    // -------------------------------------------------------------------------
    // Internal rendering helpers
    // -------------------------------------------------------------------------

    const renderChart = () => {
        if (!klineData.value || klineData.value.length === 0) {
            return
        }

        // Detect mode change (period / indicator switch) → full rebuild needed
        const currentMode = `${activePeriod.value}|${chartConfig.value?.main}|${chartConfig.value?.sub}`
        if (currentMode !== lastChartMode) {
            forceFullRender = true
            lastChartMode = currentMode
        }

        // 签名去重：数据未变且非强制时跳过渲染
        const data = klineData.value
        const lastBar = data[data.length - 1]
        const sig = `${currentMode}|${data.length}|${lastBar?.[0]}|${lastBar?.[2]}|${t0Signal?.value?.action}|${aiReport?.value ? 1 : 0}`
        if (!forceFullRender && sig === lastRenderSig) return
        lastRenderSig = sig

        if (activePeriod.value === 'min') {
            renderMinLine()
        } else {
            renderCandleStick()
        }

        forceFullRender = false // reset after render
    }

    // -------------------------------------------------------------------------
    // 分时图 (Minute Line Chart)
    // -------------------------------------------------------------------------
    const renderMinLine = () => {
        const rawData = klineData.value
        // Make a Map for quick lookup
        const dataMap = new Map()
        rawData.forEach(item => {
            // format: "YYYY-MM-DD HH:mm" -> "HH:mm"
            const t = item[0].split(' ')[1] || item[0]
            dataMap.set(t, item)
        })

        // Use pre-computed static time axis
        const times = MIN_TIMES

        // 2. Align Data
        const prices = []
        const avgPrices = []
        const vols = []
        let lastValidPrice = null

        // We need preClose for 0-axis logic
        const preClose = currentStock.value?.preClose || (rawData.length > 0 ? parseFloat(rawData[rawData.length - 1][2]) : 0)

        // 3. Populate Arrays
        times.forEach(t => {
            const item = dataMap.get(t)
            if (item) {
                const p = parseFloat(item[2])
                const avg = parseFloat(item[6])
                const vol = parseFloat(item[5])
                prices.push(isNaN(p) ? null : p)
                avgPrices.push((isNaN(avg) || avg === 0) ? null : avg)

                // Vol Color Logic: Compare with PREVIOUS valid price
                // If p > prevValidPrice -> Red, else Green
                // If it's the very first point, compare with preClose
                let isUp = false

                // Find last non-null price from `prices` array (which we just pushed to, but it might contain nulls)
                // Wait, we can't look at `prices` easily as we are building it.
                // Let's use `lastValidPrice` variable.

                let comparePrice = lastValidPrice !== null ? lastValidPrice : preClose

                // If current p is valid, update valid price tracker
                if (!isNaN(p)) {
                    if (p >= comparePrice) isUp = true
                    else isUp = false

                    lastValidPrice = p // Update for NEXT iteration
                } else {
                    // If p is null (no trade this minute), what color for volume?
                    // Volume should be 0 anyway if p is null?
                    // If vol > 0 but p is null (unlikely in this data structure), we use previous state
                }

                const barColor = isUp ? '#ff4d4f' : '#52c41a'

                vols.push({ value: vol, itemStyle: { color: barColor } })
            } else {
                prices.push(null)
                avgPrices.push(null)
                vols.push(null)
            }
        })

        // 4. Calculate Min/Max for Axis (ignoring nulls)
        const validPrices = prices.filter(p => p !== null && p > 0) // FILTER ZERO VALUES

        // Fallback logic for preClose if it's 0
        let effectivePreClose = preClose
        if (!effectivePreClose || effectivePreClose === 0) {
            if (validPrices.length > 0) {
                effectivePreClose = validPrices[0] // Use first price if preClose missing
            } else {
                effectivePreClose = 10.00 // Total fallback to avoid div by zero
            }
        }

        let maxPrice = effectivePreClose
        let minPrice = effectivePreClose
        if (validPrices.length > 0) {
            maxPrice = Math.max(...validPrices)
            minPrice = Math.min(...validPrices)
        }

        const maxDiff = Math.max(Math.abs(maxPrice - effectivePreClose), Math.abs(minPrice - effectivePreClose))
        let ratio = maxDiff / effectivePreClose
        if (ratio < 0.005) ratio = 0.005
        if (ratio > 0.10) ratio = 0.10
        ratio = ratio * 1.05

        const yMax = effectivePreClose * (1 + ratio)
        const yMin = effectivePreClose * (1 - ratio)
        const interval = (yMax - yMin) / 2
        const color = (validPrices[validPrices.length - 1] || effectivePreClose) >= effectivePreClose ? '#ff4d4f' : '#52c41a'


        const option = {
            backgroundColor: '#141414',
            animation: false,
            // grid: { top: 40, left: 60, right: 20, bottom: 30 },
            tooltip: {
                trigger: 'axis',
                appendToBody: true,
                axisPointer: { type: 'cross', label: { backgroundColor: '#333' } },
                backgroundColor: 'rgba(20, 20, 20, 0.9)',
                borderColor: '#434343',
                textStyle: { color: '#f0f0f0' },
                formatter: (params) => {
                    let res = ''
                    if (params && params.length) {
                        res += params[0].name + '<br/>'
                        params.forEach(item => {
                            const val = item.value
                            if (item.value == null) return
                            const marker = item.marker || ''
                            if (item.seriesName === 'Price') {
                                const p = Number(val)
                                const pChange = ((p - effectivePreClose) / effectivePreClose * 100).toFixed(2)
                                const pColor = p >= effectivePreClose ? '#ff4d4f' : '#52c41a'
                                res += `${marker} 当前价: <b style="color:${pColor}">${p.toFixed(2)}</b> (${pChange}%)<br/>`
                            } else if (item.seriesName === 'Avg') {
                                res += `${marker} 均价: <b style="color:#faad14">${Number(val).toFixed(2)}</b><br/>`
                            } else if (item.seriesName === 'Vol') {
                                res += `${marker} 成交量: ${Number(item.value).toFixed(2)}<br/>`
                            }
                        })
                    }
                    return res
                }
            },
            axisPointer: { link: { xAxisIndex: 'all' } },
            grid: [
                { left: 60, right: 60, top: 40, height: '60%' }, // Increase right padding for % axis
                { left: 60, right: 60, top: '75%', height: '20%' }
            ],
            xAxis: [
                {
                    type: 'category',
                    data: times,
                    axisLine: { lineStyle: { color: '#434343' } },
                    axisTick: { show: false },
                    axisLabel: { show: false }, // 隐藏第一个轴的标签
                    splitLine: { show: false }
                },
                {
                    type: 'category',
                    data: times,
                    gridIndex: 1,
                    axisLine: { lineStyle: { color: '#434343' } },
                    axisTick: { show: false },
                    axisLabel: {
                        color: '#8c8c8c',
                        interval: 29, // Show roughly every 30 mins
                        formatter: function (value) {
                            if (value === '09:30') return '09:30'
                            if (value === '11:30') return '11:30/13:00'
                            if (value === '15:00') return '15:00'
                            if (value === '09:15') return '09:15'
                            return ''
                        }
                    },
                    position: 'bottom'
                }
            ],
            yAxis: [
                // Left Axis: Price
                {
                    type: 'value',
                    scale: false,
                    min: yMin,
                    max: yMax,
                    interval: interval,
                    splitLine: { lineStyle: { color: '#262626' } },
                    axisLabel: {
                        color: (val) => {
                            // Fix imprecise float comparison by epsilon
                            if (val > effectivePreClose + 0.001) return '#ff4d4f'
                            if (val < effectivePreClose - 0.001) return '#52c41a'
                            return '#fff' // Base line white
                        },
                        formatter: (val) => val.toFixed(2)
                    }
                },
                // Volume Axis (Bottom Chart)
                {
                    type: 'value',
                    gridIndex: 1,
                    splitNumber: 2,
                    splitLine: { show: false },
                    axisLabel: { show: false }
                },
                // Right Axis: Percentage
                {
                    type: 'value',
                    scale: false,
                    min: -ratio * 100,
                    max: ratio * 100,
                    interval: ratio * 100,
                    position: 'right',
                    axisLabel: {
                        formatter: (val) => val.toFixed(2) + '%',
                        color: (val) => {
                            if (val > 0.001) return '#ff4d4f'
                            if (val < -0.001) return '#52c41a'
                            return '#fff'
                        }
                    },
                    splitLine: { show: false }
                }
            ],
            series: [
                {
                    name: 'Price',
                    type: 'line',
                    data: prices,
                    showSymbol: false,
                    symbol: 'none',
                    lineStyle: { width: 2, color: color },
                    // ★★★ Mark Line for Yesterday Close (Zero Axis) ★★★
                    markLine: {
                        silent: true,
                        symbol: 'none',
                        lineStyle: {
                            color: '#fff',
                            type: 'dashed',
                            opacity: 0.3
                        },
                        label: { show: false },
                        data: [{ yAxis: effectivePreClose }]
                    },
                    areaStyle: {
                        color: {
                            type: 'linear',
                            x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [
                                { offset: 0, color: color },
                                { offset: 1, color: 'transparent' }
                            ]
                        },
                        opacity: 0.2
                    },
                    connectNulls: true,
                    // ★★★ 信号标记点 ★★★
                    markPoint: (() => {
                        // 记录新信号（避免重复）
                        const sig = t0Signal?.value
                        if (sig && sig.action !== 'HOLD' && sig.action !== lastSignalAction) {
                            const rawData = klineData.value
                            if (rawData && rawData.length > 0) {
                                const lastBar = rawData[rawData.length - 1]
                                const timeKey = String(lastBar[0]).split(' ')[1] || lastBar[0]
                                const price = parseFloat(lastBar[2])
                                signalMarkers.push({
                                    coord: [timeKey, price],
                                    action: sig.action,
                                    value: sig.action === 'BUY' ? '▲' : '▼',
                                })
                                if (signalMarkers.length > 10) signalMarkers.shift()
                            }
                            lastSignalAction = sig.action
                        }
                        return {
                            silent: true,
                            data: signalMarkers.map(m => ({
                                coord: m.coord,
                                value: m.value,
                                itemStyle: { color: m.action === 'BUY' ? '#00cc00' : '#ff3333' },
                                label: { color: '#fff', fontSize: 10 },
                                symbol: m.action === 'BUY' ? 'arrow' : 'arrow',
                                symbolRotate: m.action === 'BUY' ? 0 : 180,
                                symbolSize: 14,
                            }))
                        }
                    })(),
                    // ★★★ Mark Area: Call Auction ★★★
                    markArea: {
                        silent: true,
                        itemStyle: {
                            color: 'rgba(250, 173, 20, 0.05)' // Subtle Yellow Tint
                        },
                        data: [
                            [
                                {
                                    name: '竞价',
                                    xAxis: '09:15',
                                    label: {
                                        show: true,
                                        position: 'insideTop',
                                        color: '#faad14',
                                        fontSize: 10
                                    }
                                },
                                {
                                    xAxis: '09:25'
                                }
                            ]
                        ]
                    }
                },
                {
                    name: 'Avg',
                    type: 'line',
                    data: avgPrices,
                    symbol: 'none',
                    lineStyle: { width: 1, color: '#faad14', opacity: 0.9 }, // Yellow line for Avg
                    connectNulls: true,
                    z: 1 // Layer on top
                },
                {
                    name: 'Vol',
                    type: 'bar',
                    xAxisIndex: 1,
                    yAxisIndex: 1,
                    data: vols
                }
            ]
        }

        chartCtrl.setOption(option, forceFullRender)
    }

    // -------------------------------------------------------------------------
    // K线图 (Candlestick Chart)
    // -------------------------------------------------------------------------
    const renderCandleStick = () => {
        const data = klineData.value
        const times = data.map(d => d[0])
        const values = data.map(d => [d[1], d[2], d[3], d[4]].map(Number))

        // Base Option
        const option = {
            backgroundColor: '#141414',
            animation: false,
            tooltip: {
                trigger: 'axis',
                appendToBody: true,
                axisPointer: { type: 'cross' },
                backgroundColor: 'rgba(20, 20, 20, 0.9)',
                borderColor: '#434343',
                textStyle: { color: '#f0f0f0', fontSize: 13 },
                formatter: (params) => {
                    if (!params || !params.length) return ''
                    let res = params[0].axisValue + '<br/>'
                    params.forEach(param => {
                        const marker = param.marker
                        let seriesName = param.seriesName
                        if (seriesName === 'KLine') seriesName = 'K线'
                        if (seriesName === 'Volume') seriesName = '成交量'

                        if (param.seriesType === 'candlestick') {
                            res += `${marker} ${seriesName}<br/>`
                            const v = param.value
                            res += `&nbsp;&nbsp;开盘价 <b style="float:right;margin-left:20px">${Number(v[1]).toFixed(2)}</b><br/>`
                            res += `&nbsp;&nbsp;收盘价 <b style="float:right;margin-left:20px">${Number(v[2]).toFixed(2)}</b><br/>`
                            res += `&nbsp;&nbsp;最低价 <b style="float:right;margin-left:20px">${Number(v[3]).toFixed(2)}</b><br/>`
                            res += `&nbsp;&nbsp;最高价 <b style="float:right;margin-left:20px">${Number(v[4]).toFixed(2)}</b><br/>`
                        } else {
                            let val = Array.isArray(param.value) ? param.value[1] : param.value
                            if (val != null && !isNaN(Number(val))) {
                                res += `${marker} ${seriesName} <b style="float:right;margin-left:20px">${Number(val).toFixed(2)}</b><br/>`
                            }
                        }
                    })
                    return res
                }
            },
            axisPointer: { link: { xAxisIndex: 'all' } },
            grid: [
                { left: 60, right: 20, top: 40, height: '55%' },
                { left: 60, right: 20, top: '70%', height: '20%' }
            ],
            xAxis: [
                { type: 'category', data: times, axisLine: { lineStyle: { color: '#434343' } }, axisLabel: { show: false } },
                { type: 'category', data: times, gridIndex: 1, axisLine: { lineStyle: { color: '#434343' } }, axisLabel: { color: '#8c8c8c' } }
            ],
            yAxis: [
                { scale: true, splitLine: { lineStyle: { color: '#262626' } }, axisLabel: { color: '#8c8c8c' } },
                { scale: true, gridIndex: 1, splitNumber: 2, axisLabel: { show: false }, splitLine: { show: false } }
            ],
            dataZoom: [
                { type: 'inside', xAxisIndex: [0, 1], start: 60, end: 100 },
                { type: 'slider', xAxisIndex: [0, 1], start: 60, end: 100, bottom: 5, height: 20, borderColor: '#333' }
            ],
            series: [
                {
                    name: 'KLine',
                    type: 'candlestick',
                    data: values,
                    itemStyle: { color: '#ff4d4f', color0: '#52c41a', borderColor: '#ff4d4f', borderColor0: '#52c41a' },
                    markLine: {
                        symbol: ['none', 'none'],
                        label: { show: true, position: 'end', formatter: '{b}: {c}' },
                        data: []
                    }
                }
            ]
        }

        // ★★★ AI Support/Pressure Visualization ★★★
        // If we have AI report, populate the markLine data
        if (aiReport.value && !aiReport.value.error) {
            const lines = []
            if (aiReport.value.pressurePrice) {
                lines.push({
                    yAxis: aiReport.value.pressurePrice,
                    name: '压力位(Pressure)',
                    lineStyle: { color: '#ff3333', type: 'dashed', width: 2 }
                })
            }
            if (aiReport.value.supportPrice) {
                lines.push({
                    yAxis: aiReport.value.supportPrice,
                    name: '支撑位(Support)',
                    lineStyle: { color: '#00cc00', type: 'dashed', width: 2 }
                })
            }
            if (lines.length > 0) {
                option.series[0].markLine.data = lines
            }
        }

        // Strategy meta markLines (box support/resistance, stop price)
        if (t0Signal?.value?.strategyMeta) {
            const meta = t0Signal.value.strategyMeta
            const sLines = []
            const box = meta.boxOscillation
            if (box?.support) {
                sLines.push({ yAxis: box.support, name: '箱体支撑',
                    lineStyle: { color: '#3ee28f', type: 'solid', width: 1, opacity: 0.5 },
                    label: { position: 'start', formatter: '{b}', fontSize: 10, color: '#3ee28f' } })
            }
            if (box?.resistance) {
                sLines.push({ yAxis: box.resistance, name: '箱体阻力',
                    lineStyle: { color: '#ff5468', type: 'solid', width: 1, opacity: 0.5 },
                    label: { position: 'start', formatter: '{b}', fontSize: 10, color: '#ff5468' } })
            }
            if (t0Signal.value.stopPrice) {
                sLines.push({ yAxis: t0Signal.value.stopPrice, name: '止损参考',
                    lineStyle: { color: '#ff5468', type: 'dotted', width: 1 },
                    label: { position: 'start', formatter: '{b}: {c}', fontSize: 10, color: '#ff5468' } })
            }
            if (sLines.length > 0) {
                const existing = option.series[0].markLine.data || []
                option.series[0].markLine.data = [...existing, ...sLines]
            }
        }

        // --- Main Indicator Overlays ---
        if (chartConfig.value.main === 'MA') {
            const ma5 = calculateMA(data, 5)
            const ma10 = calculateMA(data, 10)
            const ma20 = calculateMA(data, 20)
            option.series.push(
                { name: 'MA5', type: 'line', data: ma5, smooth: true, showSymbol: false, lineStyle: { width: 1 } },
                { name: 'MA10', type: 'line', data: ma10, smooth: true, showSymbol: false, lineStyle: { width: 1 } },
                { name: 'MA20', type: 'line', data: ma20, smooth: true, showSymbol: false, lineStyle: { width: 1 } }
            )
        } else if (chartConfig.value.main === 'BOLL') {
            const boll = calculateBOLL(data, 20, 2)
            option.series.push(
                { name: 'UPPER', type: 'line', data: boll.upper, smooth: true, showSymbol: false, lineStyle: { width: 1, opacity: 0.5 } },
                { name: 'MID', type: 'line', data: boll.mid, smooth: true, showSymbol: false, lineStyle: { width: 1, opacity: 0.5 } },
                { name: 'LOWER', type: 'line', data: boll.lower, smooth: true, showSymbol: false, lineStyle: { width: 1, opacity: 0.5 } }
            )
        }

        // --- Sub Indicator ---
        if (chartConfig.value.sub === 'MACD') {
            const macd = calculateMACD(data)
            const barData = macd.macd.map(v => ({
                value: v,
                itemStyle: { color: v >= 0 ? '#ff4d4f' : '#52c41a' }
            }))
            option.series.push(
                { name: 'DIF', type: 'line', xAxisIndex: 1, yAxisIndex: 1, data: macd.diff, showSymbol: false, lineStyle: { width: 1 } },
                { name: 'DEA', type: 'line', xAxisIndex: 1, yAxisIndex: 1, data: macd.dea, showSymbol: false, lineStyle: { width: 1 } },
                { name: 'MACD', type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: barData }
            )
        } else if (chartConfig.value.sub === 'KDJ') {
            const kdj = calculateKDJ(data)
            option.series.push(
                { name: 'K', type: 'line', xAxisIndex: 1, yAxisIndex: 1, data: kdj.k, showSymbol: false, lineStyle: { width: 1, color: '#ffec3d' } },
                { name: 'D', type: 'line', xAxisIndex: 1, yAxisIndex: 1, data: kdj.d, showSymbol: false, lineStyle: { width: 1, color: '#36cfc9' } },
                { name: 'J', type: 'line', xAxisIndex: 1, yAxisIndex: 1, data: kdj.j, showSymbol: false, lineStyle: { width: 1, color: '#ff4d4f' } }
            )
        } else {
            // Default VOL
            const vols = data.map(d => ({
                value: Number(d[5]),
                itemStyle: { color: Number(d[2]) >= Number(d[1]) ? '#ff4d4f' : '#52c41a' }
            }))
            option.series.push({ name: 'Volume', type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: vols })
        }

        chartCtrl.setOption(option, forceFullRender)
    }

    return {
        chartError,
        retryChart,
        triggerForceFullRender,
    }
}
