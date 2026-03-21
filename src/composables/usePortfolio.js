import { ref, watch, computed } from 'vue'
import { checkStopLoss, calculateRiskMetrics, calculatePositionSize, checkConcentration } from '@/services/riskManager'

/**
 * usePortfolio
 * 持仓管理、风控状态、交易记录、权益曲线（单例模式，跨路由共享状态）
 */

// --- 模块级单例 refs ---
const holdings = ref(
    JSON.parse(localStorage.getItem('molica_holdings') || '[]'),
)
const totalCapital = ref(
    parseFloat(localStorage.getItem('molica_capital')) || 0,
)
const tradeHistory = ref(
    JSON.parse(localStorage.getItem('molica_trades') || '[]'),
)
const equityCurve = ref(
    JSON.parse(localStorage.getItem('molica_equity') || '[]'),
)
const highestPrices = ref(
    JSON.parse(localStorage.getItem('molica_highest') || '{}'),
)
const riskConfig = ref(
    JSON.parse(localStorage.getItem('molica_risk_config') || '{}'),
)
const riskAlerts = ref([])

// --- 持久化（只注册一次）---
watch(holdings, (v) => localStorage.setItem('molica_holdings', JSON.stringify(v)))
watch(totalCapital, (v) => localStorage.setItem('molica_capital', String(v)))
watch(tradeHistory, (v) => localStorage.setItem('molica_trades', JSON.stringify(v)))
watch(equityCurve, (v) => localStorage.setItem('molica_equity', JSON.stringify(v)))
watch(highestPrices, (v) => localStorage.setItem('molica_highest', JSON.stringify(v)))
watch(riskConfig, (v) => localStorage.setItem('molica_risk_config', JSON.stringify(v)))

export function usePortfolio() {
    const riskMetrics = computed(() =>
        calculateRiskMetrics(tradeHistory.value, equityCurve.value),
    )

    const concentrationWarnings = computed(() =>
        checkConcentration(holdings.value, totalCapital.value),
    )

    const scanPositionRisks = () => {
        const alerts = []
        const newHighs = {}
        for (const h of holdings.value) {
            const price = h.price || 0
            if (price <= 0 || !h.cost) continue

            const prev = highestPrices.value[h.code] || h.cost
            if (price > prev) {
                newHighs[h.code] = price
            }

            const highest = newHighs[h.code] || highestPrices.value[h.code] || price
            const result = checkStopLoss(
                { ...h, highestPrice: highest },
                price,
                riskConfig.value,
            )

            if (result.action !== 'HOLD') {
                alerts.push({ ...result, code: h.code, name: h.name, price })
            }
        }
        if (Object.keys(newHighs).length > 0) {
            highestPrices.value = { ...highestPrices.value, ...newHighs }
        }
        riskAlerts.value = alerts
    }

    const recordTrade = (trade) => {
        tradeHistory.value = [...tradeHistory.value, {
            ...trade,
            time: trade.time || new Date().toISOString(),
        }]
    }

    const updateEquityCurve = () => {
        const holdingsValue = holdings.value.reduce(
            (sum, h) => sum + (h.price || h.cost) * h.amount,
            0,
        )
        const equity = totalCapital.value + holdingsValue
        const today = new Date().toISOString().split('T')[0]
        const existing = equityCurve.value.filter((e) => e.time !== today)
        equityCurve.value = [...existing, { time: today, equity }]
    }

    const setRiskConfig = (config) => {
        riskConfig.value = { ...config }
    }

    const getSuggestedPosition = (entryPrice, stopPrice) =>
        calculatePositionSize({
            totalCapital: totalCapital.value,
            entryPrice,
            stopPrice,
            currentHoldings: holdings.value,
        })

    return {
        holdings,
        totalCapital,
        tradeHistory,
        equityCurve,
        highestPrices,
        riskConfig,
        riskAlerts,
        riskMetrics,
        concentrationWarnings,
        scanPositionRisks,
        recordTrade,
        updateEquityCurve,
        setRiskConfig,
        getSuggestedPosition,
    }
}
