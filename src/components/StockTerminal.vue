<script setup>
import { ref, reactive, onMounted, onUnmounted, watch, nextTick, computed } from 'vue'
import { ChartController } from '@/utils/ChartController'
import { useMarketData } from '@/composables/useMarketData'
import { analyzeRisksWithLLM } from '@/services/aiService'
import { fetchStockDetails, fetchStockNews, fetchStockConcepts, fetchMarketIndices, fetchGlobalIndices } from '@/services/stockApi'
import { calculateMA, calculateMACD, calculateBOLL, calculateKDJ } from '@/utils/indicators'
import { StrategyEngine } from '@/services/strategyEngine'

// --- State Management ---
const chartRef = ref(null)
const activePeriod = ref('min') // 'min', 'day', 'week'
const listTab = ref('watchlist')
const searchInput = ref('')
// const showConfig = ref(false); // Unused

// Computed for Depth Visualization
const maxDepthVol = computed(() => {
    if (!orderBook.value) return 1
    let max = 0
    if (orderBook.value.asks) orderBook.value.asks.forEach(a => max = Math.max(max, a.v))
    if (orderBook.value.bids) orderBook.value.bids.forEach(b => max = Math.max(max, b.v))
    return max > 0 ? max : 1
})

// Chart Indicators Config
const chartConfig = ref({
    main: 'MA', // 'MA' | 'BOLL' | 'NONE'
    sub: 'VOL'  // 'VOL' | 'MACD' | 'KDJ'
})

const showAIModal = ref(false)
const isAnalyzing = ref(false)
const aiReport = ref(null)
const t0Signal = ref(null) // Real-time T+0 Signal
const strategyEngine = new StrategyEngine()

// Hacker Effect State
const hackerLines = ref([])
let hackerTimer = null
const HACKER_TEXTS = [
    "INITIALIZING QUANTUM CORE...",
    "ESTABLISHING SECURE CONNECTION TO EXCHANGE NODES...",
    "DECRYPTING ORDER FLOW DATA...",
    "ANALYZING DARK POOL TRANSACTIONS...",
    "CALCULATING ALPHA FACTORS...",
    "RUNNING MONTE CARLO SIMULATIONS...",
    "SCANNING FOR INSTITUTIONAL FOOTPRINTS...",
    "PARSING NEWS SENTIMENT MATRIX...",
    "DETECTING MARKET ANOMALIES...",
    "SYNCHRONIZING GLOBAL MACRO DATA...",
    "OPTIMIZING RISK PARITY MODEL..."
]

const showPositionModal = ref(false)
const positionForm = reactive({
    code: '',
    name: '',
    cost: '',
    amount: ''
})

const {
    watchlist,
    holdings,
    currentCode,
    currentStock,
    klineData,
    orderBook,
    marketStatus,
    // isPolling, // Unused
    initMockData,
    switchStock,
    startPolling,
    stopPolling,
    searchAndAddStock,
    updateHolding,
    removeStock
} = useMarketData()

const openPositionEdit = () => {
    if (!currentStock.value) return
    const h = holdings.value.find(s => s.code === currentStock.value.code)
    positionForm.code = currentStock.value.code
    positionForm.name = currentStock.value.name
    positionForm.cost = h ? h.cost : currentStock.value.price
    positionForm.amount = h ? h.amount : 1000
    showPositionModal.value = true
}

const savePosition = () => {
    updateHolding(positionForm.code, positionForm.cost, positionForm.amount)
    showPositionModal.value = false
    // 如果不在持仓列表，切换过去查看效果
    if (listTab.value !== 'holdings') {
        listTab.value = 'holdings'
    }
}

const statusMap = {
    CLOSED: { text: '已休市 (CLOSED)', color: '#8c8c8c' },
    PRE: { text: '盘前竞价 (PRE)', color: '#faad14' },
    TRADING: { text: '交易中 (LIVE)', color: '#52c41a' },
    BREAK: { text: '午间休盘 (BREAK)', color: '#1890ff' }
}


// --- Chart Controller (Non-Reactive) ---
let chartCtrl = null

onMounted(async () => {
    // 1. 初始化数据
    initMockData()

    // 2. 初始化图表控制器
    if (chartRef.value) {
        try {
            chartCtrl = new ChartController(chartRef.value)
            // 默认载入第一只股票
            if (watchlist.value.length > 0) {
                switchStock(watchlist.value[0].code)
            }
        } catch (e) {
            console.error("Failed to init chart:", e)
        }
    }

    // 3. 启动数据轮询
    startPolling()
})

onUnmounted(() => {
    stopPolling()
    if (chartCtrl) {
        chartCtrl.dispose()
        chartCtrl = null
    }
})

const startAIAnalysis = async () => {
    if (!currentStock.value) return

    showAIModal.value = true
    if (aiReport.value && aiReport.value.code === currentCode.value) return // cache check

    isAnalyzing.value = true
    aiReport.value = null // reset

    // Start Hacker Matrix Effect
    hackerLines.value = []
    if (hackerTimer) clearInterval(hackerTimer)
    hackerTimer = setInterval(() => {
        const timestamp = new Date().toISOString().split('T')[1].substring(0, 8)
        const hex = Math.floor(Math.random() * 65535).toString(16).toUpperCase().padStart(4, '0')
        const text = HACKER_TEXTS[Math.floor(Math.random() * HACKER_TEXTS.length)]
        hackerLines.value.push(`[${timestamp}] PTR:${hex} >> ${text}`)
        if (hackerLines.value.length > 15) hackerLines.value.shift()
    }, 50)

    try {
        // Enforce minimum analysis time for dramatic effect (2s)
        const minTime = new Promise(resolve => setTimeout(resolve, 2500))

        const [details, news, concepts, marketIndices, globalIndices] = await Promise.all([
            fetchStockDetails(currentCode.value),
            fetchStockNews(currentCode.value),
            fetchStockConcepts(currentCode.value),
            fetchMarketIndices(),
            fetchGlobalIndices(),
            minTime
        ])

        const stockInfo = {
            name: currentStock.value.name,
            code: currentCode.value,
            price: currentStock.value.price,
            changePercent: ((currentStock.value.price - currentStock.value.preClose) / currentStock.value.preClose * 100).toFixed(2)
        }

        const report = await analyzeRisksWithLLM(stockInfo, details, klineData.value, news, concepts, marketIndices, globalIndices)
        aiReport.value = { ...report, code: currentCode.value } // attach code for cache
    } catch (e) {
        console.error(e)
        aiReport.value = { error: true, summary: "分析失败，请稍后重试。" }
    } finally {
        clearInterval(hackerTimer)
        isAnalyzing.value = false
    }
}

// --- Watchers ---
watch([activePeriod], async () => {
    // 切换周期时重新加载数据
    await switchStock(currentCode.value, activePeriod.value)
    aiReport.value = null // clear report on switch
    t0Signal.value = null
})

watch(() => chartConfig.value, () => {
    // 指标切换，立即重绘
    if (activePeriod.value !== 'min') {
        renderChart()
    }
}, { deep: true })

watch([klineData], async () => {
    if (!chartCtrl) return
    await nextTick()
    renderChart()

    // T+0 Strategy Analysis (Only in Min mode and Trading hours)
    if (activePeriod.value === 'min' && klineData.value && klineData.value.length > 0) {
        t0Signal.value = strategyEngine.analyze(klineData.value)
    } else {
        t0Signal.value = null
    }
}, { deep: false })

// --- Rendering Logic ---
const renderChart = () => {
    if (!klineData.value || klineData.value.length === 0) {
        // 可以显示 Loading 或 Empty 状态
        return
    }

    if (activePeriod.value === 'min') {
        renderMinLine()
    } else {
        renderCandleStick()
    }
}

const renderMinLine = () => {
    const rawData = klineData.value
    // Make a Map for quick lookup
    const dataMap = new Map()
    rawData.forEach(item => {
        // format: "YYYY-MM-DD HH:mm" -> "HH:mm"
        const t = item[0].split(' ')[1] || item[0]
        dataMap.set(t, item)
    })

    // 1. Generate Full Time Axis (09:15 - 15:00)
    const times = []
    const pushTime = (h, m) => {
        times.push(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`)
    }
    // Call Auction: 09:15-09:25
    for (let m = 15; m <= 25; m++) pushTime(9, m)
    // Gap: 09:26-09:29 (Visual gap only, we don't display labels usually, but axis needs continuity if linear? No, category axis.)
    // Standard: 09:30 - 11:30
    for (let m = 30; m <= 59; m++) pushTime(9, m)
    for (let h = 10; h <= 11; h++) {
        for (let m = 0; m <= 59; m++) {
            if (h == 11 && m > 30) break
            pushTime(h, m)
        }
    }
    // Afternoon: 13:00 - 15:00
    for (let h = 13; h <= 15; h++) {
        for (let m = 0; m <= 59; m++) {
            if (h == 15 && m > 0) break
            pushTime(h, m)
        }
    }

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
                        if (item.seriesName === 'Price') {
                            const p = Number(val)
                            const pChange = ((p - effectivePreClose) / effectivePreClose * 100).toFixed(2)
                            const pColor = p >= effectivePreClose ? '#ff4d4f' : '#52c41a'
                            res += `Price: <b style="color:${pColor}">${p.toFixed(2)}</b> (${pChange}%)<br/>`
                        } else if (item.seriesName === 'Avg') {
                            res += `Avg: <b style="color:#faad14">${Number(val).toFixed(2)}</b><br/>`
                        } else if (item.seriesName === 'Vol') {
                            res += `Vol: ${item.value}<br/>`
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

    chartCtrl.setOption(option, true)
}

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
            axisPointer: { type: 'cross' }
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
                itemStyle: { color: '#ff4d4f', color0: '#52c41a', borderColor: '#ff4d4f', borderColor0: '#52c41a' }
            }
        ]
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

    chartCtrl.setOption(option, true)
}

const riskKeyMap = {
    market: '市场风险',
    valuation: '估值风险',
    financial: '财务风险',
    sentiment: '情绪风险',
    liquidity: '流动性'
}

const getRiskLabel = (key) => riskKeyMap[key] || key

// --- Interactions ---
const handleSearch = async () => {
    if (!searchInput.value) return

    const stock = await searchAndAddStock(searchInput.value)
    if (stock) {
        await switchStock(stock.code)
    } else {
        alert('未找到该股票，请输入正确的6位代码')
    }
    searchInput.value = ''
}

// --- Helpers ---
const formatNum = (v) => typeof v === 'number' ? v.toFixed(2) : '--'
const getDeltaClass = (curr, pre) => {
    if (!curr || !pre) return ''
    return curr >= pre ? 'text-up' : 'text-down'
}
const getPercent = (curr, pre) => {
    if (!curr || !pre) return '0.00%'
    const p = ((curr - pre) / pre) * 100
    return (p > 0 ? '+' : '') + p.toFixed(2) + '%'
}

const formatAnalysis = (text) => {
    if (!text) return ''

    // 1. Process Key Terms Highlighting
    let formatted = text.replace(/(但是|然而|风险|优势|总结|建议|关注|多头|空头|MACD|RSI)/g, '<span style="color:#00f3ff">$1</span>')

    // 2. Format Numbered Lists (only match "1. ", "2. " at start of line to avoid decimals)
    // Matches start of line or newline, followed by single digit 1-9, dot, space
    formatted = formatted.replace(/(^|[\n\r])([1-9]\.)\s/g, '$1<br/><span style="color:#00ff41; font-weight:bold; margin-right:4px;">$2</span> ')

    // 3. Clean up leading breaks
    if (formatted.startsWith('<br/>')) formatted = formatted.substring(5)

    return formatted
}

const getPL = (stock) => {
    if (!stock.cost) return null
    return (stock.price - stock.cost) * stock.amount
}
const getPLPercent = (stock) => {
    if (!stock.cost) return null
    return ((stock.price - stock.cost) / stock.cost) * 100
}


</script>

<template>
    <div class="terminal-layout">
        <!-- Sidebar -->
        <aside class="sidebar">
            <div class="brand">
                <div class="logo">M</div>
                <div class="title">MOLICA <span class="tag">QUANT</span></div>
            </div>

            <div class="nav-tabs">
                <div class="tab" :class="{active: listTab === 'watchlist'}" @click="listTab = 'watchlist'">自选监控</div>
                <div class="tab" :class="{active: listTab === 'holdings'}" @click="listTab = 'holdings'">持仓组合</div>
            </div>

            <div class="stock-list">
                <div v-for="stock in (listTab === 'watchlist' ? watchlist : holdings)" :key="stock.code" class="stock-item" :class="{ active: currentCode === stock.code }" @click="switchStock(stock.code)">
                    <button class="delete-btn" @click.stop="removeStock(stock.code, listTab)">×</button>
                    <div class="row header">
                        <span class="name">{{ stock.name }}</span>
                        <span class="price" :class="getDeltaClass(stock.price, stock.preClose)">
                            {{ formatNum(stock.price) }}
                        </span>
                    </div>
                    <!-- Watchlist Meta -->
                    <div v-if="listTab === 'watchlist'" class="row meta">
                        <span class="code">{{ stock.code }}</span>
                        <span class="change" :class="getDeltaClass(stock.price, stock.preClose)">
                            {{ getPercent(stock.price, stock.preClose) }}
                        </span>
                    </div>
                    <!-- Holdings Meta (P/L) -->
                    <div v-else class="row meta">
                        <span class="code" style="font-size: 10px; color: #666">持仓:{{ stock.amount }}</span>
                        <span class="change" :class="stock.price >= stock.cost ? 'text-up' : 'text-down'">
                            {{ getPL(stock) > 0 ? '+' : '' }}{{ getPL(stock)?.toFixed(0) }} / {{ getPLPercent(stock)?.toFixed(2) }}%
                        </span>
                    </div>
                </div>
            </div>
        </aside>

        <!-- Main Content -->
        <main class="workspace">
            <!-- Header -->
            <header class="top-bar">
                <div class="market-badge" v-if="marketStatus" :class="marketStatus.toLowerCase()">
                    <span class="dot"></span>
                    <span class="text">{{ statusMap[marketStatus]?.text || 'OFFLINE' }}</span>
                </div>
                <div class="stock-display">
                    <h1 v-if="currentStock">
                        {{ currentStock.code }} <span :class="getDeltaClass(currentStock.price, currentStock.preClose)">{{ currentStock.name }}</span>
                    </h1>
                    <h1 v-else class="placeholder">请选择资产</h1>
                </div>

                <div class="controls">
                    <div class="period-selector">
                        <button :class="{active: activePeriod === 'min'}" @click="activePeriod = 'min'">分时</button>
                        <button :class="{active: activePeriod === 'day'}" @click="activePeriod = 'day'">日K</button>
                        <button :class="{active: activePeriod === 'week'}" @click="activePeriod = 'week'">周K</button>
                    </div>
                    <button class="ai-btn" @click="startAIAnalysis">
                        <span class="icon">⚡</span> 风险扫描
                    </button>
                    <button class="ai-btn" style="background: #2a1215; border-color: #5c0011; color: #ffccc7;" @click="openPositionEdit">
                        <span class="icon">📝</span> 记账
                    </button>
                    <div class="search-wrap">
                        <input v-model="searchInput" @keyup.enter="handleSearch" placeholder="搜索股票代码/名称..." />
                    </div>
                </div>
            </header>

            <!-- Chart Toolbar (New Feature B) -->
            <div class="chart-toolbar" v-if="activePeriod !== 'min'">
                <div class="group">
                    <span class="label">主图:</span>
                    <button :class="{active: chartConfig.main === 'MA'}" @click="chartConfig.main = 'MA'">MA</button>
                    <button :class="{active: chartConfig.main === 'BOLL'}" @click="chartConfig.main = 'BOLL'">BOLL</button>
                    <button :class="{active: chartConfig.main === 'NONE'}" @click="chartConfig.main = 'NONE'">隐藏</button>
                </div>
                <div class="group">
                    <span class="label">副图:</span>
                    <button :class="{active: chartConfig.sub === 'VOL'}" @click="chartConfig.sub = 'VOL'">VOL</button>
                    <button :class="{active: chartConfig.sub === 'MACD'}" @click="chartConfig.sub = 'MACD'">MACD</button>
                    <button :class="{active: chartConfig.sub === 'KDJ'}" @click="chartConfig.sub = 'KDJ'">KDJ</button>
                </div>
            </div>

            <!-- Chart Container -->
            <div class="chart-wrapper">
                <div ref="chartRef" class="chart-canvas"></div>
            </div> <!-- Context Panel -->
            <div class="context-panel">
                <div class="panel-section depth-section">
                    <h3>市场深度 (MARKET DEPTH)</h3>
                    <div v-if="orderBook" class="order-book-split">
                        <!-- Left Column: Bids (Buy) -->
                        <div class="book-col bids-col">
                            <div class="col-header">买盘 (Bids)</div>
                            <div v-for="(item, i) in orderBook.bids" :key="'bid-'+i" class="book-row">
                                <div class="depth-fill bid-bg" :style="{width: (item.v / maxDepthVol * 100) + '%'}"></div>
                                <span class="label">买{{ i+1 }}</span>
                                <span class="price text-up">{{ item.p > 0 ? item.p.toFixed(2) : '--' }}</span>
                                <span class="vol">{{ item.v > 0 ? item.v : '-' }}</span>
                            </div>
                        </div>

                        <!-- Middle Divider / Current Price -->
                        <div class="center-axis">
                            <div class="spread-p">{{ currentStock?.price.toFixed(2) }}</div>
                        </div>

                        <!-- Right Column: Asks (Sell) -->
                        <div class="book-col asks-col">
                            <div class="col-header">卖盘 (Asks)</div>
                            <!-- Show Sell 1 at Top, Sell 5 at Bottom for standard alignment?
                               Actually usually side-by-side means:
                               Left: Bid 1...5
                               Right: Ask 1...5
                               So lowest ask (Sell 1) should be at top.
                            -->
                            <div v-for="(item, i) in orderBook.asks" :key="'ask-'+i" class="book-row">
                                <div class="depth-fill ask-bg" :style="{width: (item.v / maxDepthVol * 100) + '%'}"></div>
                                <span class="label">卖{{ i+1 }}</span>
                                <span class="price text-down">{{ item.p > 0 ? item.p.toFixed(2) : '--' }}</span>
                                <span class="vol">{{ item.v > 0 ? item.v : '-' }}</span>
                            </div>
                        </div>
                    </div>
                    <div v-else class="empty-state">
                        <div class="scanner"></div>
                        连接交易所 L2 数据流...
                    </div>
                </div>

                <div class="panel-section signal-section">
                    <h3>AI 决策信号 (DECISION)</h3>

                    <div class="ai-dashboard">
                        <!-- High Priority Signal -->
                        <div v-if="t0Signal && t0Signal.action !== 'HOLD'" class="signal-card flash-alert">
                            <div class="card-header">
                                <span class="pulse-icon red"></span>
                                <span class="sig-title">QUANT INTERVENTION</span>
                            </div>
                            <div class="main-action" :class="t0Signal.action === 'BUY' ? 'color-long' : 'color-short'">
                                {{ t0Signal.action }}
                            </div>
                            <div class="sig-reason">{{ t0Signal.message }}</div>
                            <div class="confidence-bar">
                                <div class="fill" :style="{width: (t0Signal.confidence * 100) + '%'}"></div>
                            </div>
                        </div>

                        <!-- Standard Verdict -->
                        <div class="signal-card standard" v-else>
                            <div class="card-header">
                                <span class="pulse-icon cyan"></span>
                                <span class="sig-title">STRATEGY ENGINE</span>
                            </div>

                            <div v-if="aiReport" class="verdict-content">
                                <div class="main-action" :class="{
                                     'color-long': aiReport.suggestion.includes('买') || aiReport.suggestion.includes('增'),
                                     'color-short': aiReport.suggestion.includes('卖') || aiReport.suggestion.includes('减'),
                                     'color-neutral': !aiReport.suggestion.includes('买') && !aiReport.suggestion.includes('卖')
                                 }">
                                    {{ aiReport.suggestion }}
                                </div>
                                <div class="conf-stat">
                                    <span>信心指数</span>
                                    <div class="conf-dots">
                                        <span v-for="n in 5" :key="n" class="dot" :class="{active: n <= Math.round(parseFloat(aiReport.confidence)/20)}"></span>
                                    </div>
                                    <span class="val">{{ aiReport.confidence }}</span>
                                </div>
                                <div class="last-updated">最后更新: 刚刚</div>
                            </div>

                            <div v-else class="verdict-loading">
                                <div class="scan-line"></div>
                                <div class="text">DEEPSEEK R1 INFERENCING...</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main> <!-- AI Risk Analysis Modal -->
        <div v-if="showAIModal" class="modal-overlay" @click.self="showAIModal = false">
            <div class="modal-content glass-effect">
                <div class="modal-header">
                    <h2>智能风险评估终端 (RISK ASSESSMENT)</h2>
                    <button class="close-btn" @click="showAIModal = false">×</button>
                </div>

                <div v-if="isAnalyzing" class="hacker-container">
                    <div class="cyber-scan-line"></div>
                    <div class="hacker-console">
                        <div v-for="(line, idx) in hackerLines" :key="idx" class="console-line">
                            {{ line }}
                        </div>
                        <div class="typing-cursor">█</div>
                    </div>
                </div>

                <div v-else-if="aiReport" class="report-content">
                    <div class="score-card">
                        <div class="score-circle" :style="{ '--score': aiReport.score }">
                            <span class="score-val">{{ aiReport.score }}</span>
                            <span class="score-label">综合评分</span>
                        </div>
                        <div class="main-verdict">
                            <div class="risk-badge" :class="aiReport.riskLevel === '高风险' ? 'risk-high' : 'risk-low'">
                                {{ aiReport.riskLevel }}
                            </div>
                            <h3>{{ aiReport.suggestion }} <span class="confidence">信心指数: {{ aiReport.confidence }}</span></h3>
                            <p class="summary">{{ aiReport.summary }}</p>
                        </div>
                    </div>

                    <div class="risk-grid">
                        <div class="risk-item" v-for="(val, key) in aiReport.riskFactors" :key="key">
                            <label>{{ getRiskLabel(key) }}</label>
                            <div class="progress-bar">
                                <div class="fill" :style="{ width: val * 10 + '%', background: val > 7 ? '#ff4d4f' : '#1890ff' }"></div>
                            </div>
                            <span class="val">{{ val }}/10</span>
                        </div>
                    </div>

                    <div v-if="aiReport.negativeAlerts.length > 0" class="alert-box">
                        <h4>⚠️ 重大风险预警 (NEGATIVE ALERTS)</h4>
                        <ul>
                            <li v-for="alert in aiReport.negativeAlerts" :key="alert">{{ alert }}</li>
                        </ul>
                    </div>

                    <div class="analysis-text">
                        <div class="box">
                            <h4>基本面深度分析 (杜邦视角)</h4>
                            <div class="text-content" v-html="formatAnalysis(aiReport.fundamentalAnalysis)"></div>
                        </div>
                        <div class="box">
                            <h4>技术面趋势研判</h4>
                            <div class="text-content" v-html="formatAnalysis(aiReport.technicalAnalysis)"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Position Edit Modal -->
        <div v-if="showPositionModal" class="modal-overlay" @click.self="showPositionModal = false">
            <div class="modal-content glass-effect" style="width: 400px; height: auto;">
                <div class="modal-header">
                    <h2>持仓录入 (POSITION ENTRY)</h2>
                    <button class="close-btn" @click="showPositionModal = false">×</button>
                </div>
                <div class="form-content" style="padding: 30px;">
                    <div class="form-item">
                        <label>股票名称</label>
                        <div class="static-val">{{ positionForm.name }} ({{ positionForm.code }})</div>
                    </div>
                    <div class="form-item">
                        <label>成本均价 (Avg Cost)</label>
                        <input type="number" v-model="positionForm.cost" placeholder="输入成本价" />
                    </div>
                    <div class="form-item">
                        <label>持仓数量 (Amount)</label>
                        <input type="number" v-model="positionForm.amount" placeholder="输入股数" />
                    </div>
                    <div class="form-actions" style="margin-top: 20px; text-align: right;">
                        <button class="cancel-btn" @click="showPositionModal = false">取消</button>
                        <button class="save-btn" @click="savePosition">确认录入</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
/* AESTHETIC: Cyberpunk / Bloomberg Terminal / High Contrast */
:root {
    --bg-dark: #000000;
    --bg-panel: #141414;
    --border: #333;
    --text-main: #e0e0e0;
    --text-dim: #888;
    --color-up: #ff4d4f;
    --color-down: #52c41a;
    --accent: #1890ff;
}

/* Global Scrollbar Hiding */
::-webkit-scrollbar {
    display: none;
}
* {
    -ms-overflow-style: none;
    scrollbar-width: none;
}

.terminal-layout {
    display: flex;
    height: 100vh;
    width: 100vw;
    background: #000;
    color: #e0e0e0;
    font-family: "SF Mono", "Roboto Mono", Consolas, monospace;
    overflow: hidden;
}

/* Sidebar */
.sidebar {
    width: 300px;
    border-right: 1px solid rgba(0, 243, 255, 0.2);
    display: flex;
    flex-direction: column;
    background: rgba(10, 15, 20, 0.85);
    box-shadow: 2px 0 20px rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(10px);
}
.brand {
    padding: 20px;
    border-bottom: 1px solid rgba(0, 243, 255, 0.1);
    display: flex;
    align-items: center;
    gap: 12px;
    background: linear-gradient(180deg, rgba(0, 243, 255, 0.05), transparent);
}
.brand .logo {
    width: 24px;
    height: 24px;
    background: #00f3ff;
    color: #000;
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 10px #00f3ff;
}
.brand .tag {
    font-size: 10px;
    background: rgba(0, 243, 255, 0.1);
    color: #00f3ff;
    border: 1px solid rgba(0, 243, 255, 0.3);
    padding: 2px 4px;
    border-radius: 0;
    margin-left: 8px;
    text-transform: uppercase;
    letter-spacing: 1px;
}

.nav-tabs {
    display: flex;
    border-bottom: 1px solid rgba(0, 243, 255, 0.1);
}
.nav-tabs .tab {
    flex: 1;
    text-align: center;
    padding: 12px;
    font-size: 12px;
    cursor: pointer;
    color: #666;
    transition: all 0.3s;
    letter-spacing: 1px;
    text-transform: uppercase;
    border-bottom: 2px solid transparent;
}
.nav-tabs .tab:hover {
    color: #00f3ff;
    background: rgba(0, 243, 255, 0.05);
    text-shadow: 0 0 5px rgba(0, 243, 255, 0.5);
}
.nav-tabs .tab.active {
    color: #00f3ff;
    border-bottom: 2px solid #00f3ff;
    background: rgba(0, 243, 255, 0.1);
    box-shadow: inset 0 -10px 20px -10px rgba(0, 243, 255, 0.2);
    font-weight: 700;
}

.stock-list {
    flex: 1;
    overflow-y: auto;
    /* Hide Scrollbar */
    scrollbar-width: none; /* Firefox */
    -ms-overflow-style: none; /* IE/Edge */
}
.stock-list::-webkit-scrollbar {
    display: none; /* Chrome/Safari */
}
.stock-item {
    position: relative;
    padding: 12px 16px;
    padding-right: 40px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    cursor: pointer;
    transition: all 0.2s ease;
    overflow: hidden;
}
.stock-item:hover {
    background: rgba(0, 243, 255, 0.05);
    border-left: 2px solid rgba(0, 243, 255, 0.5);
}

/* 美学升级：滑动式删除抽屉 (Slide-out Drawer) */
.delete-btn {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 40px;

    transform: translateX(100%);

    background: #1f1f1f;
    border: none;
    border-left: 1px solid #333;

    color: #666;
    font-size: 20px;
    font-weight: 300;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;

    transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1),
        background-color 0.2s, color 0.2s;
    z-index: 10;
}

.stock-item:hover .delete-btn {
    transform: translateX(0);
}

.delete-btn:hover {
    background: rgba(255, 77, 79, 0.2);
    color: #ff4d4f;
    box-shadow: inset 4px 0 10px rgba(0, 0, 0, 0.5);
    border-left: 1px solid #ff4d4f;
}
.delete-btn:active {
    background: #ff4d4f;
    color: #000;
}

.stock-item.active {
    background: rgba(0, 243, 255, 0.1);
    border-left: 2px solid #00f3ff;
    box-shadow: inset 0 0 15px rgba(0, 243, 255, 0.1);
}
.stock-item.active .name-code .name {
    color: #fff;
    text-shadow: 0 0 5px #00f3ff;
}
.stock-item .row {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
}
.stock-item .name {
    font-weight: 500;
    font-size: 14px;
}
.stock-item .code {
    font-size: 12px;
    color: #666;
}
.stock-item .change {
    font-size: 12px;
}

/* Main Workspace */
.workspace {
    flex: 1;
    display: flex;
    flex-direction: column;
}
.top-bar {
    height: 64px;
    border-bottom: 1px solid #333;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 24px;
    background: #0a0a0a;
}
.stock-display h1 {
    margin: 0;
    font-size: 18px;
    font-weight: 400;
    letter-spacing: 1px;
}
.stock-display .placeholder {
    color: #666;
}

.controls {
    display: flex;
    gap: 16px;
    align-items: center;
}
.period-selector {
    display: flex;
    border: 1px solid #333;
    border-radius: 2px;
}
.period-selector button {
    background: transparent;
    border: none;
    color: #666;
    padding: 6px 12px;
    cursor: pointer;
    font-family: inherit;
    font-size: 12px;
}
.period-selector button:hover {
    color: #fff;
}
.period-selector button.active {
    background: #333;
    color: #fff;
}
.search-wrap input {
    background: #141414;
    border: 1px solid #333;
    padding: 6px 12px;
    color: #fff;
    font-family: inherit;
    font-size: 12px;
    width: 160px;
    outline: none;
}
.search-wrap input:focus {
    border-color: #666;
}

/* Chart */
.chart-wrapper {
    flex: 3;
    background: #141414;
    position: relative;
    border-bottom: 1px solid #333;
}
.chart-canvas {
    width: 100%;
    height: 100%;
}

/* Context Panel */
.context-panel {
    flex: 1;
    display: flex;
    background: #000;
    flex-wrap: wrap; /* Allow wrapping on small screens */
    overflow: hidden; /* Prevent spillover */
}
.panel-section {
    flex: 1;
    min-width: 240px; /* Prevent squeezing */
    border-right: 1px solid #333;
    padding: 12px; /* Reduce padding slightly */
    display: flex;
    flex-direction: column;
}
.panel-section h3 {
    margin: 0 0 12px 0;
    font-size: 12px;
    color: #666;
    font-weight: normal;
}
.empty-state {
    color: #444;
    font-size: 12px;
    border: 1px dashed #333;
    padding: 20px;
    text-align: center;
}

/* Text Colors */
.text-up {
    color: #ff4d4f !important;
}
.text-down {
    color: #52c41a !important;
}

/* AI Analysis Button */
.ai-btn {
    background: #1f1f1f;
    border: 1px solid #333;
    color: #e0e0e0;
    padding: 0 16px;
    height: 32px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    cursor: pointer;
    transition: all 0.3s;
    margin-right: 12px;
}
.ai-btn:hover {
    background: #333;
    border-color: #1890ff;
    color: #1890ff;
    box-shadow: 0 0 10px rgba(24, 144, 255, 0.2);
}

/* Modal Styles */
.modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(0, 5, 10, 0.9);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
}
.modal-content {
    width: 900px;
    max-width: 95vw;
    max-height: 90vh;
    overflow-y: auto;
    background: rgba(10, 12, 16, 0.95);
    border: 1px solid #00f3ff;
    box-shadow: 0 0 30px rgba(0, 243, 255, 0.2),
        inset 0 0 20px rgba(0, 243, 255, 0.05); /* Inner & Outer glow */
    animation: slideIn 0.3s cubic-bezier(0.23, 1, 0.32, 1);
    position: relative;
    /* Corner decorations using clip-path could be added here, but border-image is safer for square layouts */
}
@keyframes slideIn {
    from {
        transform: scale(0.95) translateY(20px);
        opacity: 0;
    }
    to {
        transform: scale(1) translateY(0);
        opacity: 1;
    }
}
.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 24px;
    border-bottom: 1px solid rgba(0, 243, 255, 0.3);
    background: linear-gradient(90deg, rgba(0, 243, 255, 0.1), transparent);
    position: sticky;
    top: 0;
    z-index: 10;
    backdrop-filter: blur(10px);
}
.modal-header h2 {
    margin: 0;
    font-size: 18px;
    color: #fff;
    letter-spacing: 2px;
    text-transform: uppercase;
    text-shadow: 0 0 10px rgba(0, 243, 255, 0.8);
    display: flex;
    align-items: center;
    gap: 10px;
}
.modal-header h2::before {
    content: "";
    display: block;
    width: 4px;
    height: 16px;
    background: #00f3ff;
    box-shadow: 0 0 8px #00f3ff;
}
.close-btn {
    background: none;
    border: 1px solid transparent;
    color: #666;
    font-size: 24px;
    cursor: pointer;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
}
.close-btn:hover {
    color: #ff4d4f;
    border-color: #ff4d4f;
    box-shadow: 0 0 8px rgba(255, 77, 79, 0.5);
    background: rgba(255, 77, 79, 0.1);
}

.loading-state {
    padding: 60px;
    text-align: center;
    color: #666;
}
.scanner {
    width: 100%;
    height: 4px;
    background: linear-gradient(90deg, transparent, #00f3ff, transparent);
    animation: scan 1.5s ease-in-out infinite;
    margin-bottom: 20px;
    box-shadow: 0 0 15px #00f3ff;
}

/* T+0 Signal Styles */
.t0-active-box {
    background: rgba(0, 243, 255, 0.05); /* Cyan tint */
    padding: 12px;
    border-radius: 0;
    border: 1px solid rgba(0, 243, 255, 0.4);
    box-shadow: 0 0 15px rgba(0, 243, 255, 0.1);
    position: relative;
    overflow: hidden;
}
.t0-active-box::after {
    content: "";
    position: absolute;
    top: -50%;
    left: -50%;
    width: 200%;
    height: 200%;
    background: linear-gradient(
        45deg,
        transparent,
        rgba(255, 255, 255, 0.03),
        transparent
    );
    animation: holographic 3s linear infinite;
    pointer-events: none;
}
@keyframes holographic {
    0% {
        transform: translateY(-50%) rotate(0deg);
    }
    100% {
        transform: translateY(0%) rotate(360deg);
    }
}

.t0-badge {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 0;
    font-size: 12px;
    font-weight: bold;
    color: #000;
    margin-bottom: 8px;
    text-transform: uppercase;
    letter-spacing: 1px;
}
.bg-red {
    background: #ff003c;
    box-shadow: 0 0 10px #ff003c;
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.5);
}
.bg-green {
    background: #00ff41;
    box-shadow: 0 0 10px #00ff41;
    color: #000;
    border: 1px solid rgba(0, 0, 0, 0.5);
}
.t0-reason {
    color: #e0e0e0;
    font-size: 14px;
    margin-bottom: 6px;
    text-shadow: 0 0 2px rgba(0, 0, 0, 0.8);
}
.t0-conf {
    color: #00f3ff;
    font-size: 10px;
    font-family: "Share Tech Mono", "Consolas", monospace;
    opacity: 0.8;
}

.t0-hold {
    color: #555;
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 0;
}
.pulse {
    color: #00f3ff;
    animation: pulse 1s infinite alternate;
    text-shadow: 0 0 5px #00f3ff;
}

.report-content {
    padding: 30px;
}

/* Score Card */
.score-card {
    display: flex;
    align-items: center;
    gap: 30px;
    margin-bottom: 30px;
    padding: 25px;
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid #333;
    border-left: 4px solid #00f3ff;
    backdrop-filter: blur(5px);
}
.score-circle {
    flex-shrink: 0;
    width: 90px;
    height: 90px;
    border-radius: 50%;
    border: 2px solid #333;
    border-top: 2px solid #00f3ff;
    border-right: 2px solid rgba(0, 243, 255, 0.3);
    border-bottom: 2px solid transparent;
    border-left: 2px solid rgba(0, 243, 255, 0.3);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: radial-gradient(
        circle,
        rgba(0, 243, 255, 0.1) 0%,
        rgba(0, 0, 0, 0) 70%
    );
    box-shadow: 0 0 20px rgba(0, 243, 255, 0.15);
    animation: spin-glow 4s linear infinite;
    position: relative;
}
/* Counter-rotate content to keep text straight */
.score-content-wrapper {
    animation: spin-glow-reverse 4s linear infinite;
    display: flex;
    flex-direction: column;
    align-items: center;
}
@keyframes spin-glow {
    0% {
        transform: rotate(0deg);
        box-shadow: 0 0 10px rgba(0, 243, 255, 0.1);
    }
    50% {
        box-shadow: 0 0 25px rgba(0, 243, 255, 0.3);
    }
    100% {
        transform: rotate(360deg);
        box-shadow: 0 0 10px rgba(0, 243, 255, 0.1);
    }
}
@keyframes spin-glow-reverse {
    0% {
        transform: rotate(0deg);
    }
    100% {
        transform: rotate(-360deg);
    }
}

.score-val {
    font-size: 28px;
    font-weight: bold;
    color: #fff;
    text-shadow: 0 0 10px #00f3ff;
    font-family: "Rajdhani", sans-serif;
}
.score-label {
    font-size: 10px;
    color: #00f3ff;
    letter-spacing: 1px;
}

.main-verdict {
    flex: 1;
    min-width: 0;
} /* 确保文字区域可以收缩 */
.main-verdict h3 {
    font-size: 24px;
    margin: 0 0 8px 0;
    color: #fff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.confidence {
    font-size: 12px;
    font-weight: normal;
    color: #666;
    margin-left: 10px;
}
.summary {
    color: #aaa;
    font-size: 14px;
    margin: 0;
    line-height: 1.5;
}
.risk-badge {
    display: inline-block;
    padding: 4px 8px;
    font-size: 12px;
    margin-bottom: 8px;
    background: #333;
    border-radius: 2px;
}
.risk-high {
    background: rgba(92, 0, 17, 0.8);
    color: #ff4d4f;
    border: 1px solid #ff4d4f;
}
.risk-low {
    background: rgba(19, 82, 0, 0.8);
    color: #52c41a;
    border: 1px solid #52c41a;
}

/* Risk Grid */
.risk-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 15px;
    margin-bottom: 30px;
    background: #1a1a1a;
    padding: 15px;
    border-radius: 4px;
}
.risk-item label {
    display: block;
    font-size: 10px;
    color: #888;
    margin-bottom: 6px;
}
.progress-bar {
    height: 6px;
    background: #333;
    margin-bottom: 4px;
    border-radius: 3px;
    overflow: hidden;
}
.progress-bar .fill {
    height: 100%;
    transition: width 0.5s;
    border-radius: 3px;
}
.risk-item .val {
    font-size: 12px;
    color: #ccc;
    font-family: "Roboto Mono", monospace;
}

/* Analysis Text */
.analysis-text {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
}
.box {
    background: #0a0a0a;
    padding: 20px;
    border: 1px solid #333;
    border-radius: 4px;
}
.box:hover {
    border-color: rgba(0, 243, 255, 0.3);
}
.box h4 {
    margin: 0 0 12px 0;
    font-size: 13px;
    color: #00f3ff;
    text-transform: uppercase;
    letter-spacing: 2px;
    border-bottom: 1px dashed rgba(0, 243, 255, 0.3);
    padding-bottom: 8px;
    text-shadow: 0 0 5px rgba(0, 243, 255, 0.5);
}
.text-content {
    font-size: 13px;
    line-height: 1.6;
    color: #ccc;
    text-align: left;
    font-family: "Segoe UI", sans-serif;
    white-space: pre-wrap; /* Respect newlines from AI */
    max-height: 400px;
    overflow-y: auto;
    padding-right: 8px;
}
/* Scrollbar for text content */
.text-content::-webkit-scrollbar {
    width: 4px;
    display: block;
}
.text-content::-webkit-scrollbar-thumb {
    background: rgba(0, 243, 255, 0.2);
    border-radius: 2px;
}
.text-content::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.3);
}

.alert-box {
    margin-bottom: 20px;
    padding: 15px;
    background: rgba(255, 0, 60, 0.05); /* Cyberpunk Red */
    border-left: 3px solid #ff003c;
    border-top: 1px solid rgba(255, 0, 60, 0.2);
    border-right: 1px solid rgba(255, 0, 60, 0.2);
    border-bottom: 1px solid rgba(255, 0, 60, 0.2);
    box-shadow: inset 0 0 20px rgba(255, 0, 60, 0.1);
}
.alert-box h4 {
    color: #ff003c;
    margin: 0 0 10px 0;
    font-size: 14px;
    text-transform: uppercase;
    letter-spacing: 1px;
    display: flex;
    align-items: center;
    gap: 8px;
}
.alert-box h4::before {
    content: "!";
    display: flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    background: #ff003c;
    color: #000;
    font-weight: bold;
    font-size: 12px;
}
.alert-box ul {
    margin: 0;
    padding-left: 20px;
    color: #ffccc7;
    font-size: 13px;
    font-family: "Share Tech Mono", monospace;
}

/* Chart Toolbar */
.chart-toolbar {
    height: 36px;
    background: rgba(10, 15, 20, 0.95);
    border-bottom: 1px solid rgba(0, 243, 255, 0.1);
    display: flex;
    align-items: center;
    padding: 0 16px;
    gap: 20px;
}
.chart-toolbar .group {
    display: flex;
    align-items: center;
    gap: 8px;
}
.chart-toolbar .label {
    font-size: 10px;
    color: #00f3ff;
    margin-right: 4px;
    text-transform: uppercase;
    opacity: 0.7;
}
.chart-toolbar button {
    background: transparent;
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: #888;
    font-size: 10px;
    padding: 4px 10px;
    cursor: pointer;
    border-radius: 0;
    transition: all 0.2s;
}
.chart-toolbar button:hover {
    color: #00f3ff;
    border-color: #00f3ff;
    box-shadow: 0 0 5px rgba(0, 243, 255, 0.3);
}
.chart-toolbar button.active {
    background: rgba(0, 243, 255, 0.1);
    color: #00f3ff;
    border-color: #00f3ff;
    box-shadow: inset 0 0 10px rgba(0, 243, 255, 0.1);
    font-weight: bold;
}

/* --- Mobile Responsiveness (Feature C) --- */
@media (max-width: 768px) {
    .terminal-layout {
        flex-direction: column;
    }

    .sidebar {
        width: 100%;
        height: auto;
        max-height: 200px;
        border-right: none;
        border-bottom: 1px solid rgba(0, 243, 255, 0.2);
    }
    .brand {
        padding: 10px;
    }
    .stock-list {
        display: none;
    }

    .top-bar {
        padding: 0 12px;
        height: auto;
        flex-wrap: wrap;
        padding-bottom: 8px;
    }
    .stock-display h1 {
        font-size: 18px;
        margin: 8px 0;
    }

    .controls {
        width: 100%;
        justify-content: space-between;
    }
    .period-selector button {
        padding: 4px 8px;
    }
    .search-wrap input {
        width: 100px;
    }

    .context-panel {
        flex-direction: column;
        height: auto;
    }
    .panel-section {
        border-right: none;
        border-bottom: 1px solid rgba(0, 243, 255, 0.2);
    }

    /* Modal Adjustment */
    .modal-content {
        width: 100%;
        height: 100%;
        max-height: 100vh;
        border-radius: 0;
    }
    .score-card {
        flex-direction: column;
        align-items: flex-start;
        gap: 15px;
    }
    .risk-grid {
        grid-template-columns: 1fr;
        gap: 8px;
    }
    .analysis-text {
        grid-template-columns: 1fr;
    }
}

/* Form Styles */
.form-item {
    margin-bottom: 20px;
}
.form-item label {
    display: block;
    color: #00f3ff;
    font-size: 12px;
    margin-bottom: 8px;
    text-transform: uppercase;
}
.form-item input {
    width: 100%;
    background: rgba(0, 0, 0, 0.5);
    border: 1px solid rgba(0, 243, 255, 0.3);
    padding: 10px;
    color: #fff;
    font-family: inherit;
    transition: all 0.3s;
}
.form-item input:focus {
    border-color: #00f3ff;
    box-shadow: 0 0 10px rgba(0, 243, 255, 0.2);
    outline: none;
}
.form-item .static-val {
    color: #00f3ff;
    font-weight: bold;
    font-size: 16px;
}
.save-btn {
    background: rgba(0, 243, 255, 0.2);
    color: #00f3ff;
    border: 1px solid #00f3ff;
    padding: 8px 24px;
    cursor: pointer;
    font-size: 12px;
    text-transform: uppercase;
    transition: all 0.2s;
}
.cancel-btn {
    background: transparent;
    color: #666;
    border: 1px solid transparent;
    padding: 8px 16px;
    cursor: pointer;
    font-size: 12px;
    margin-right: 10px;
}
.save-btn:hover {
    background: #00f3ff;
    color: #000;
    box-shadow: 0 0 15px rgba(0, 243, 255, 0.5);
}
.cancel-btn:hover {
    color: #fff;
}

/* Market Status Badge */
.market-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border-radius: 0;
    font-size: 11px;
    font-family: "JetBrains Mono", "Fira Code", monospace;
    font-weight: 700;
    margin-right: 20px;
    background: rgba(0, 0, 0, 0.6);
    border: 1px solid #333;
    height: 32px;
    letter-spacing: 1px;
    box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.5);
}
.market-badge .dot {
    width: 8px;
    height: 8px;
    border-radius: 1px; /* Square dot */
    background: #444;
}
.market-badge.trading .dot {
    background: #00ff41; /* Matrix Green */
    box-shadow: 0 0 8px #00ff41;
    animation: blink 0.5s steps(2) infinite;
}
.market-badge.trading {
    border-color: #00ff41;
    color: #00ff41;
    background: rgba(0, 255, 65, 0.05);
    box-shadow: 0 0 5px rgba(0, 255, 65, 0.1);
}

.market-badge.pre .dot {
    background: #faad14;
    box-shadow: 0 0 8px #faad14;
}
.market-badge.pre {
    border-color: #faad14;
    color: #faad14;
    background: rgba(250, 173, 20, 0.05);
}

.market-badge.break .dot {
    background: #00f3ff;
}
.market-badge.break {
    border-color: #00f3ff;
    color: #00f3ff;
    background: rgba(0, 243, 255, 0.05);
}

.market-badge.closed .dot {
    background: #ff003c;
}
.market-badge.closed {
    border-color: #ff003c;
    color: #ff003c;
    opacity: 0.7;
}

/* Hacker / Matrix Analysis Effect */
.hacker-container {
    padding: 20px;
    height: 300px;
    background: #000;
    position: relative;
    overflow: hidden;
    border: 1px solid #333;
    display: flex;
    flex-direction: column;
    font-family: "Share Tech Mono", "Courier New", monospace;
}

.cyber-scan-line {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 2px;
    background: #00f3ff;
    box-shadow: 0 0 10px #00f3ff;
    animation: scan-vertical 2s linear infinite;
    z-index: 5;
    opacity: 0.5;
}
@keyframes scan-vertical {
    0% {
        top: 0%;
        opacity: 0;
    }
    10% {
        opacity: 1;
    }
    90% {
        opacity: 1;
    }
    100% {
        top: 100%;
        opacity: 0;
    }
}

.hacker-console {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-end; /* Keep text at bottom */
    color: #00ff41; /* Matrix Green */
    font-size: 13px;
    line-height: 1.6;
    text-shadow: 0 0 2px rgba(0, 255, 65, 0.5);
    z-index: 2;
}

.console-line {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.typing-cursor {
    display: inline-block;
    color: #00f3ff;
    animation: blink 0.1s infinite; /* Very fast blink */
    margin-top: 5px;
}

/* Add CRT Scanline Background Effect */
.hacker-container::before {
    content: " ";
    display: block;
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    right: 0;
    background: linear-gradient(
            rgba(18, 16, 16, 0) 50%,
            rgba(0, 0, 0, 0.25) 50%
        ),
        linear-gradient(
            90deg,
            rgba(255, 0, 0, 0.06),
            rgba(0, 255, 0, 0.02),
            rgba(0, 0, 255, 0.06)
        );
    z-index: 3;
    background-size: 100% 2px, 3px 100%;
    pointer-events: none;
}

/* Order Book Split Layout */
.order-book-split {
    display: flex;
    justify-content: space-between;
    gap: 4px;
    height: 100%;
}
.book-col {
    flex: 1;
    display: flex;
    flex-direction: column;
}
.col-header {
    text-align: center;
    font-size: 10px;
    color: #666;
    margin-bottom: 4px;
    text-transform: uppercase;
    border-bottom: 1px solid #333;
}
.center-axis {
    width: 0;
    border-left: 1px dashed #333;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    margin: 0 2px;
}
.center-axis .spread-p {
    position: absolute;
    background: #000;
    padding: 2px 4px;
    color: #fff;
    font-size: 11px;
    font-weight: bold;
    border: 1px solid #333;
    white-space: nowrap;
    z-index: 10;
}

.book-col .book-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: relative;
    height: 20px;
    margin-bottom: 1px;
    font-family: "Share Tech Mono", monospace;
    font-size: 11px;
}
.book-col .book-row:hover {
    background: rgba(255, 255, 255, 0.05);
}

/* Specific styling for Left/Right columns */
.bids-col .book-row {
    flex-direction: row;
}
.asks-col .book-row {
    flex-direction: row;
} /* Keep consistent label direction or flip? */
/* Actually standard is Price on Middle, Volume on Outside, or Label on Outside.
   Let's do: Label - Price - Volume for both but optimized.
*/

.book-row .label {
    width: 20px;
    color: #888;
    z-index: 2;
    font-size: 10px;
}
.book-row .price {
    flex: 1;
    text-align: right;
    z-index: 2;
    font-weight: bold;
    padding-right: 4px;
}
.book-row .vol {
    width: 30px;
    text-align: right;
    color: #aaa;
    z-index: 2;
    font-size: 10px;
}

.depth-fill {
    position: absolute;
    top: 0;
    bottom: 0;
    opacity: 0.2;
    z-index: 1;
    transition: width 0.3s ease;
}
.bids-col .depth-fill {
    right: 0;
    background: #ff3333;
} /* Fill from right on left col? No, usually fill from left/right depends on design. Let's fill from edge. */
/* Let's make bars fill from left to right for both, standard bar chart */
.depth-fill {
    right: 0;
}
.ask-bg {
    background: #00cc00;
}
.bid-bg {
    background: #ff3333;
}

/* AI Dashboard Styles */
.ai-dashboard {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
}
.signal-card {
    background: rgba(0, 20, 30, 0.4);
    border: 1px solid rgba(0, 243, 255, 0.2);
    padding: 12px;
    position: relative;
    overflow: hidden;
}
/* Flashing Alert Card */
.signal-card.flash-alert {
    background: rgba(255, 0, 60, 0.1);
    border: 1px solid #ff003c;
    animation: alert-pulse 2s infinite;
}
@keyframes alert-pulse {
    0% {
        box-shadow: 0 0 5px rgba(255, 0, 60, 0.1);
        border-color: rgba(255, 0, 60, 0.5);
    }
    50% {
        box-shadow: 0 0 15px rgba(255, 0, 60, 0.3);
        border-color: #ff003c;
    }
    100% {
        box-shadow: 0 0 5px rgba(255, 0, 60, 0.1);
        border-color: rgba(255, 0, 60, 0.5);
    }
}

.card-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    padding-bottom: 4px;
}
.sig-title {
    font-size: 10px;
    letter-spacing: 1px;
    color: #888;
    text-transform: uppercase;
}
.pulse-icon {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #555;
    box-shadow: 0 0 5px currentColor;
    animation: blink 1s infinite;
}
.pulse-icon.red {
    background: #ff003c;
    color: #ff003c;
}
.pulse-icon.cyan {
    background: #00f3ff;
    color: #00f3ff;
}

.main-action {
    font-size: 24px;
    font-weight: 800;
    text-align: center;
    margin: 8px 0;
    letter-spacing: 2px;
    text-shadow: 0 0 10px currentColor;
}
.color-long {
    color: #ff3333;
}
.color-short {
    color: #00cc00;
}
.color-neutral {
    color: #aaa;
}

.sig-reason {
    font-size: 11px;
    color: #ccc;
    line-height: 1.3;
    margin-bottom: 8px;
    text-align: center;
}
.confidence-bar {
    height: 4px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 2px;
    overflow: hidden;
}
.confidence-bar .fill {
    height: 100%;
    background: #ff003c;
    box-shadow: 0 0 5px #ff003c;
}

/* Standard Verdict Styles */
.verdict-content {
    text-align: center;
}
.conf-stat {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 8px;
    font-size: 10px;
    color: #888;
    margin-top: 8px;
}
.conf-dots {
    display: flex;
    gap: 2px;
}
.conf-dots .dot {
    width: 3px;
    height: 6px;
    background: #333;
    transform: skewX(-20deg);
}
.conf-dots .dot.active {
    background: #00f3ff;
    box-shadow: 0 0 4px #00f3ff;
}
.last-updated {
    text-align: right;
    font-size: 9px;
    color: #444;
    margin-top: 8px;
}

.verdict-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 80px;
    color: #555;
    font-size: 10px;
}
</style>
