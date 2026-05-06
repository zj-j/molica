<template>
    <div class="aq-claw">
        <h3 class="aq-section-title">白爪 Claw 五维分析</h3>
        <p class="aq-section-desc">量化特征 + 技术策略 + 市场环境 + 行为因子 + AI情绪 综合评估</p>

        <div class="aq-claw-search">
            <input v-model="stockQuery" placeholder="输入股票代码" class="aq-claw-input" @keyup.enter="runClawAnalysis" />
            <button class="aq-btn aq-btn--primary" @click="runClawAnalysis" :disabled="analyzing || !stockQuery.trim()">
                {{ analyzing ? '分析中...' : 'Claw 分析' }}
            </button>
        </div>

        <div v-if="analyzing" class="aq-claw-loading">
            <div class="aq-spinner"></div>
            <span>正在运行五维分析...</span>
        </div>

        <div v-if="result && !analyzing" class="aq-claw-result">
            <div class="aq-claw-header">
                <h3>{{ result.stockName }} ({{ result.stockCode }})</h3>
                <div class="aq-claw-total-score">
                    <span class="aq-claw-score-num">{{ result.clawScore }}</span>
                    <span class="aq-claw-score-label">Claw Score</span>
                </div>
            </div>

            <!-- 五维雷达（文字版） -->
            <div class="aq-claw-dimensions">
                <div v-for="dim in result.dimensions" :key="dim.name" class="aq-claw-dim">
                    <div class="aq-claw-dim-header">
                        <span class="aq-claw-dim-name">{{ dim.name }}</span>
                        <span class="aq-claw-dim-score">{{ dim.score }}/100</span>
                    </div>
                    <div class="aq-claw-dim-bar">
                        <div class="aq-claw-dim-fill" :style="{ width: dim.score + '%' }" :class="dimClass(dim.score)"></div>
                    </div>
                    <p class="aq-claw-dim-desc">{{ dim.desc }}</p>
                </div>
            </div>

            <!-- 操作建议 -->
            <div class="aq-claw-advice">
                <h4>综合建议</h4>
                <p>{{ result.advice }}</p>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import { searchStocks, fetchKlineData, fetchStockDetails } from '@/services/stockApi'
import { analyzeQuant } from '@/services/antiQuantApi'
import { runAllStrategies, analyzeMarketRegime } from '@/strategies/index'

const stockQuery = ref('')
const analyzing = ref(false)
const result = ref(null)

const dimClass = (score) => {
    if (score >= 70) return 'dim-high'
    if (score >= 40) return 'dim-mid'
    return 'dim-low'
}

const runClawAnalysis = async () => {
    if (!stockQuery.value.trim()) return
    analyzing.value = true
    result.value = null

    try {
        const results = await searchStocks(stockQuery.value.trim())
        if (results.length === 0) { analyzing.value = false; return }
        const stock = results[0]

        const [kline, details] = await Promise.all([
            fetchKlineData(stock.code, 'day'),
            fetchStockDetails(stock.code),
        ])

        // 1. 量化特征
        const quant = analyzeQuant({
            turnover: details.turnover || 0,
            change: details.changePercent || 0,
            amplitude: 0,
            volume: details.vol || 0,
        })
        const quantScore = Math.min(quant.score, 100)

        // 2. 技术策略
        let strategyScore = 50
        let activeCount = 0
        if (kline.length >= 30) {
            const strat = runAllStrategies(kline)
            activeCount = strat.activeStrategies.length
            const buySignals = strat.signals.filter(s => s.direction === 'BUY').length
            const sellSignals = strat.signals.filter(s => s.direction === 'SELL').length
            strategyScore = Math.min(50 + (buySignals - sellSignals) * 10, 100)
            strategyScore = Math.max(strategyScore, 0)
        }

        // 3. 市场环境
        let regimeScore = 50
        let regimeDesc = '数据不足'
        if (kline.length >= 30) {
            const regime = analyzeMarketRegime(kline)
            regimeDesc = regime.description
            if (regime.regime === 'TRENDING') regimeScore = 75
            else if (regime.regime === 'VOLATILE') regimeScore = 35
            else if (regime.regime === 'RANGING') regimeScore = 55
        }

        // 4. 行为因子（简化）
        const behaviorScore = kline.length >= 5
            ? Math.min(50 + (kline.slice(-5).filter(d => parseFloat(d[2]) > parseFloat(d[1])).length - 2) * 15, 100)
            : 50

        // 5. AI情绪（简化分数）
        const sentimentScore = quantScore > 60 ? 40 : 65

        // Claw综合分
        const clawScore = Math.round(
            quantScore * 0.25 + strategyScore * 0.25 + regimeScore * 0.2 + behaviorScore * 0.15 + sentimentScore * 0.15
        )

        let advice = '建议观望'
        if (clawScore >= 70) advice = '综合指标偏多，可考虑积极参与，注意控制仓位'
        else if (clawScore >= 50) advice = '信号中性偏多，建议小仓试探，设好止损'
        else if (clawScore >= 30) advice = '多项指标偏空，建议谨慎观望或轻仓'
        else advice = '综合指标明显偏空，建议回避'

        result.value = {
            stockName: stock.name,
            stockCode: stock.code,
            clawScore,
            dimensions: [
                { name: '量化特征', score: quantScore, desc: quant.reason },
                { name: '技术策略', score: strategyScore, desc: `${activeCount}个策略产生信号` },
                { name: '市场环境', score: regimeScore, desc: regimeDesc },
                { name: '行为因子', score: behaviorScore, desc: `近5日阳线比例分析` },
                { name: 'AI情绪', score: sentimentScore, desc: quantScore > 60 ? '量化活跃，散户情绪偏谨慎' : '量化不明显，情绪相对平稳' },
            ],
            advice,
        }
    } catch (e) {
        console.error('Claw分析失败:', e)
    } finally {
        analyzing.value = false
    }
}
</script>

<style scoped>
.aq-claw {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0 0 4px; }
.aq-section-desc { font-size: 13px; color: rgba(255, 255, 255, 0.45); margin: 0 0 12px; }
.aq-claw-search { display: flex; gap: 12px; margin-bottom: 12px; flex-shrink: 0; }
.aq-claw-input { width: 300px; padding: 8px 16px; background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 4px; color: #fff; font-size: 13px; }
.aq-btn { padding: 8px 24px; border: none; border-radius: 4px; font-size: 13px; cursor: pointer; font-weight: 600; }
.aq-btn--primary { background: #1890ff; color: #fff; }
.aq-btn--primary:disabled { opacity: 0.5; }
.aq-claw-loading { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 24px 0; color: rgba(255, 255, 255, 0.5); }
.aq-spinner { width: 20px; height: 20px; border: 2px solid rgba(24, 144, 255, 0.3); border-top-color: #1890ff; border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.aq-claw-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-shrink: 0; }
.aq-claw-header h3 { font-size: 18px; color: #fff; margin: 0; }
.aq-claw-total-score { text-align: center; }
.aq-claw-score-num { font-size: 36px; font-weight: 700; color: #52c41a; font-family: var(--font-mono); display: block; }
.aq-claw-score-label { font-size: 12px; color: rgba(255, 255, 255, 0.45); text-transform: uppercase; letter-spacing: 1px; }
.aq-claw-dimensions { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; flex: 1; min-height: 0; overflow-y: auto; }
.aq-claw-dim { background: rgba(0, 0, 0, 0.15); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 10px 12px; }
.aq-claw-dim-header { display: flex; justify-content: space-between; margin-bottom: 8px; }
.aq-claw-dim-name { font-size: 13px; color: rgba(255, 255, 255, 0.85); font-weight: 500; }
.aq-claw-dim-score { font-size: 13px; color: rgba(255, 255, 255, 0.65); font-family: var(--font-mono); }
.aq-claw-dim-bar { height: 6px; background: rgba(255, 255, 255, 0.1); border-radius: 3px; overflow: hidden; margin-bottom: 8px; }
.aq-claw-dim-fill { height: 100%; border-radius: 3px; transition: width 0.3s; }
.dim-high { background: #52c41a; }
.dim-mid { background: #faad14; }
.dim-low { background: #ff4d4f; }
.aq-claw-dim-desc { font-size: 12px; color: rgba(255, 255, 255, 0.45); margin: 0; }
.aq-claw-advice { background: rgba(82, 196, 26, 0.08); border: 1px solid rgba(82, 196, 26, 0.2); border-radius: 8px; padding: 16px; }
.aq-claw-advice h4 { font-size: 13px; color: #52c41a; margin: 0 0 8px; }
.aq-claw-advice p { font-size: 13px; color: rgba(255, 255, 255, 0.75); margin: 0; line-height: 1.6; }
</style>
