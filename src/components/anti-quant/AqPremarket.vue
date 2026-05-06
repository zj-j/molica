<template>
    <div class="aq-premarket">
        <h3 class="aq-section-title">AI早盘预测</h3>
        <p class="aq-section-desc">基于全球指数隔夜变动 + 前日量化高分股，预测开盘行为</p>

        <button class="aq-btn aq-btn--primary" @click="runPrediction" :disabled="predicting">
            {{ predicting ? '预测中...' : '生成早盘预测' }}
        </button>

        <!-- 全球指数 -->
        <div v-if="globalIndices.length > 0" class="aq-pm-section">
            <h4>全球指数隔夜变动</h4>
            <div class="aq-pm-indices">
                <div v-for="idx in globalIndices" :key="idx.name" class="aq-pm-index">
                    <span class="aq-pm-index-name">{{ idx.name }}</span>
                    <span :class="['aq-pm-index-change', idx.changePercent >= 0 ? 'text-red' : 'text-green']">
                        {{ idx.changePercent >= 0 ? '+' : '' }}{{ idx.changePercent?.toFixed(2) }}%
                    </span>
                </div>
            </div>
        </div>

        <!-- 预测结果 -->
        <div v-if="predictions.length > 0" class="aq-pm-section">
            <h4>开盘行为预测</h4>
            <div class="aq-pm-cards">
                <div v-for="p in predictions" :key="p.code" class="aq-pm-card">
                    <div class="aq-pm-card-header">
                        <span class="aq-pm-card-name">{{ p.name }}</span>
                        <span class="aq-pm-card-code">{{ p.code }}</span>
                    </div>
                    <div class="aq-pm-card-body">
                        <div class="aq-pm-prediction" :class="'pred-' + p.prediction">
                            {{ p.prediction }}
                        </div>
                        <div class="aq-pm-confidence">
                            置信度: {{ p.confidence }}%
                        </div>
                        <p class="aq-pm-reason">{{ p.reason }}</p>
                    </div>
                </div>
            </div>
        </div>

        <div v-if="!predicting && predictions.length === 0 && globalIndices.length === 0" class="aq-pm-empty">
            点击"生成早盘预测"开始分析
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import { fetchGlobalIndices } from '@/services/stockApi'
import { useAntiQuant } from '@/composables/useAntiQuant'

const { scanResults } = useAntiQuant()
const predicting = ref(false)
const globalIndices = ref([])
const predictions = ref([])

const runPrediction = async () => {
    predicting.value = true
    predictions.value = []
    try {
        globalIndices.value = await fetchGlobalIndices()

        const topStocks = [...(scanResults.value.qualified || [])]
            .sort((a, b) => b.monitorScore - a.monitorScore)
            .slice(0, 5)

        if (topStocks.length === 0) {
            predictions.value = [{ name: '暂无数据', code: '-', prediction: '中性', confidence: 0, reason: '请先运行反量化扫描' }]
            return
        }

        const globalTrend = globalIndices.value.reduce((sum, i) => sum + (i.changePercent || 0), 0) / Math.max(globalIndices.value.length, 1)

        predictions.value = topStocks.map(stock => {
            const isStrong = stock.monitorScore >= 70
            let prediction = '中性'
            let confidence = 50
            let reason = ''

            if (globalTrend > 0.5 && isStrong) {
                prediction = '高开'
                confidence = 65 + Math.min(stock.monitorScore / 5, 15)
                reason = `外围指数正面(${globalTrend.toFixed(1)}%)，量化评分${stock.monitorScore}，惯性上攻`
            } else if (globalTrend < -0.5 && isStrong) {
                prediction = '低开高走'
                confidence = 55
                reason = `外围疲软但量化资金活跃，预计低开后承接`
            } else if (globalTrend < -1) {
                prediction = '低开'
                confidence = 60 + Math.abs(globalTrend) * 3
                reason = `外围大跌(${globalTrend.toFixed(1)}%)，A股承压`
            } else {
                prediction = '平开'
                confidence = 45
                reason = `外围波动有限，关注盘中量能变化`
            }

            return { name: stock.name, code: stock.code, prediction, confidence: Math.min(confidence, 90).toFixed(0), reason }
        })
    } catch (e) {
        console.error('早盘预测失败:', e)
    } finally {
        predicting.value = false
    }
}
</script>

<style scoped>
.aq-premarket {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0 0 4px; }
.aq-section-desc { font-size: 13px; color: rgba(255, 255, 255, 0.45); margin: 0 0 12px; }
.aq-btn { padding: 8px 24px; border: none; border-radius: 4px; font-size: 13px; cursor: pointer; font-weight: 600; }
.aq-btn--primary { background: #1890ff; color: #fff; margin-bottom: 12px; flex-shrink: 0; }
.aq-btn--primary:disabled { opacity: 0.5; }
.aq-pm-section { margin-bottom: 12px; }
.aq-pm-section h4 { font-size: 13px; color: rgba(255, 255, 255, 0.65); margin: 0 0 12px; }
.aq-pm-indices { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; }
.aq-pm-index { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 6px; padding: 10px 16px; display: flex; flex-direction: column; gap: 4px; min-width: 120px; }
.aq-pm-index-name { font-size: 12px; color: rgba(255, 255, 255, 0.55); }
.aq-pm-index-change { font-size: 16px; font-weight: 700; font-family: var(--font-mono); }
.text-red { color: #ff4d4f; }
.text-green { color: #52c41a; }
.aq-pm-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
.aq-pm-card { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 16px; }
.aq-pm-card-header { display: flex; gap: 8px; align-items: center; margin-bottom: 12px; }
.aq-pm-card-name { font-size: 14px; color: #fff; font-weight: 500; flex: 1; }
.aq-pm-card-code { font-size: 12px; color: rgba(255, 255, 255, 0.45); font-family: var(--font-mono); }
.aq-pm-prediction { display: inline-block; padding: 4px 12px; border-radius: 4px; font-size: 13px; font-weight: 600; margin-bottom: 8px; }
.pred-高开 { background: rgba(255, 77, 79, 0.15); color: #ff4d4f; }
.pred-低开 { background: rgba(82, 196, 26, 0.15); color: #52c41a; }
.pred-平开, .pred-中性 { background: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.65); }
.pred-低开高走 { background: rgba(250, 173, 20, 0.15); color: #faad14; }
.aq-pm-confidence { font-size: 12px; color: rgba(255, 255, 255, 0.55); font-family: var(--font-mono); margin-bottom: 8px; }
.aq-pm-reason { font-size: 12px; color: rgba(255, 255, 255, 0.55); margin: 0; line-height: 1.5; }
.aq-pm-empty { text-align: center; padding: 24px 0; color: rgba(255, 255, 255, 0.3); font-size: 13px; }
</style>
