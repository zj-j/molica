import { ref, watch } from 'vue'
import { StrategyEngine } from '@/services/strategyEngine'
import {
    approximateChipDistribution,
    detectMoneyFlow,
    calculateSentimentFactor,
} from '@/utils/behavioralFactors'

/**
 * useT0Signal
 * T+0 实时策略信号分析
 */
export function useT0Signal({ klineData, activePeriod }) {
    const t0Signal = ref(null)
    const strategyEngine = new StrategyEngine()

    watch([klineData], () => {
        if (klineData.value && klineData.value.length > 0) {
            if (klineData.value.length >= 60) {
                const chip = approximateChipDistribution(klineData.value, 60)
                const moneyFlow = detectMoneyFlow(klineData.value, 30)
                const sentiment = calculateSentimentFactor(klineData.value)
                strategyEngine.setBehavioralFactors({ chip, moneyFlow, sentiment })
            }
            t0Signal.value = strategyEngine.analyze(klineData.value)
        } else {
            t0Signal.value = null
        }
    }, { deep: false })

    return { t0Signal }
}
