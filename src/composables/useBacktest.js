import { ref, computed } from 'vue'
import { fetchKlineData } from '@/services/stockApi'
import { analyzeSignals } from '@/services/strategyEngine'

/**
 * useBacktest
 * 回测引擎 composable — 获取历史K线 + 逐条遍历运行策略 + 模拟交易 + 统计
 */
export function useBacktest() {
    const config = ref({
        code: '',
        period: 'day',
        capital: 100000,
        positionRatio: 0.5,       // 每次买入仓位比例
        stopLossPercent: 5,       // 止损百分比
        takeProfitPercent: 10,    // 止盈百分比
    })

    const isRunning = ref(false)
    const progress = ref(0)
    const results = ref(null)

    const hasResults = computed(() => results.value !== null)

    const runBacktest = async () => {
        if (!config.value.code || isRunning.value) return
        isRunning.value = true
        progress.value = 0
        results.value = null

        try {
            const rawData = await fetchKlineData(config.value.code, config.value.period)
            if (!rawData || rawData.length < 30) {
                results.value = { error: '历史数据不足（需至少30根K线）' }
                return
            }

            const total = rawData.length
            let cash = config.value.capital
            let position = 0          // 持股数量
            let entryPrice = 0        // 买入价
            const trades = []
            const equityCurve = []
            let winCount = 0
            let lossCount = 0
            let totalProfit = 0
            let totalLoss = 0
            let maxEquity = config.value.capital
            let maxDrawdown = 0

            for (let i = 30; i < total; i++) {
                progress.value = Math.round(((i - 30) / (total - 30)) * 100)

                const slice = rawData.slice(0, i + 1)
                const bar = rawData[i]
                const price = parseFloat(bar[2])   // close
                const date = bar[0]

                // 运行策略分析
                let signal = null
                try {
                    signal = analyzeSignals(slice, config.value.period)
                } catch {
                    // 策略分析失败，跳过
                }

                // 交易逻辑
                if (position > 0) {
                    const pnlPercent = ((price - entryPrice) / entryPrice) * 100
                    const shouldStopLoss = pnlPercent <= -config.value.stopLossPercent
                    const shouldTakeProfit = pnlPercent >= config.value.takeProfitPercent
                    const shouldSell = signal?.action === 'SELL'

                    if (shouldStopLoss || shouldTakeProfit || shouldSell) {
                        const proceeds = position * price
                        const profit = proceeds - position * entryPrice
                        cash += proceeds

                        trades.push({
                            type: 'SELL',
                            date,
                            price,
                            amount: position,
                            profit,
                            reason: shouldStopLoss ? '止损' : shouldTakeProfit ? '止盈' : '信号卖出',
                        })

                        if (profit > 0) { winCount++; totalProfit += profit }
                        else { lossCount++; totalLoss += Math.abs(profit) }

                        position = 0
                        entryPrice = 0
                    }
                } else {
                    if (signal?.action === 'BUY' && signal?.confidence >= 0.5) {
                        const investAmount = cash * config.value.positionRatio
                        const shares = Math.floor(investAmount / price / 100) * 100
                        if (shares >= 100) {
                            const cost = shares * price
                            cash -= cost
                            position = shares
                            entryPrice = price

                            trades.push({
                                type: 'BUY',
                                date,
                                price,
                                amount: shares,
                                reason: `信号买入 (${(signal.confidence * 100).toFixed(0)}%)`,
                            })
                        }
                    }
                }

                // 记录权益曲线
                const equity = cash + position * price
                equityCurve.push({ date, equity })

                if (equity > maxEquity) maxEquity = equity
                const dd = ((maxEquity - equity) / maxEquity) * 100
                if (dd > maxDrawdown) maxDrawdown = dd
            }

            // 如果最后还有持仓，按最后价格平仓
            if (position > 0) {
                const lastPrice = parseFloat(rawData[total - 1][2])
                cash += position * lastPrice
                const profit = position * (lastPrice - entryPrice)
                trades.push({
                    type: 'SELL', date: rawData[total - 1][0], price: lastPrice,
                    amount: position, profit, reason: '回测结束平仓',
                })
                if (profit > 0) { winCount++; totalProfit += profit }
                else { lossCount++; totalLoss += Math.abs(profit) }
            }

            const finalEquity = cash
            const totalReturn = ((finalEquity - config.value.capital) / config.value.capital) * 100
            const totalTrades = winCount + lossCount
            const winRate = totalTrades > 0 ? (winCount / totalTrades * 100) : 0
            const profitFactor = totalLoss > 0 ? totalProfit / totalLoss : totalProfit > 0 ? Infinity : 0

            results.value = {
                finalEquity,
                totalReturn,
                totalTrades,
                winCount,
                lossCount,
                winRate,
                profitFactor,
                maxDrawdown,
                trades,
                equityCurve,
                startDate: rawData[30]?.[0] || '',
                endDate: rawData[total - 1]?.[0] || '',
            }

            progress.value = 100
        } catch (e) {
            console.error('[Backtest] failed:', e)
            results.value = { error: '回测失败: ' + (e.message || '未知错误') }
        } finally {
            isRunning.value = false
        }
    }

    return {
        config,
        isRunning,
        progress,
        results,
        hasResults,
        runBacktest,
    }
}
