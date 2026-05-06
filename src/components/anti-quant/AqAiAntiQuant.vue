<template>
    <div class="aq-ai-anti">
        <h3 class="aq-section-title">AI·反量化批量分析</h3>
        <p class="aq-section-desc">对扫描结果中 Top 10 高分股进行 AI 智能评估</p>

        <div class="aq-ai-controls">
            <button class="aq-btn aq-btn--primary" @click="startBatchAnalysis" :disabled="analyzing || topStocks.length === 0">
                {{ analyzing ? `分析中 (${progress}/${topStocks.length})` : '批量分析' }}
            </button>
            <span v-if="topStocks.length === 0" class="aq-ai-hint">请先运行反量化扫描</span>
        </div>

        <div v-if="topStocks.length > 0" class="aq-ai-cards">
            <div v-for="(stock, idx) in topStocks" :key="stock.code" class="aq-ai-card">
                <div class="aq-ai-card-header">
                    <span class="aq-ai-card-rank">#{{ idx + 1 }}</span>
                    <span class="aq-ai-card-name">{{ stock.name }}</span>
                    <span class="aq-ai-card-code">{{ stock.code }}</span>
                    <span class="aq-ai-card-score">{{ stock.monitorScore }}分</span>
                </div>
                <div v-if="stock._aiResult" class="aq-ai-card-body">
                    <div class="aq-ai-card-row">
                        <span class="aq-ai-label">AI评分</span>
                        <span class="aq-ai-value">{{ stock._aiResult.score }}</span>
                    </div>
                    <div class="aq-ai-card-row">
                        <span class="aq-ai-label">风险等级</span>
                        <span class="aq-ai-value" :class="'risk-' + stock._aiResult.riskLevel">{{ stock._aiResult.riskLevel }}</span>
                    </div>
                    <div class="aq-ai-card-row">
                        <span class="aq-ai-label">建议</span>
                        <span class="aq-ai-value">{{ stock._aiResult.suggestion }}</span>
                    </div>
                    <p class="aq-ai-card-summary">{{ stock._aiResult.summary }}</p>
                </div>
                <div v-else-if="stock._aiLoading" class="aq-ai-card-loading">
                    <div class="aq-spinner"></div> 分析中...
                </div>
                <div v-else class="aq-ai-card-pending">等待分析</div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAntiQuant } from '@/composables/useAntiQuant'
import { fetchKlineData, fetchStockDetails } from '@/services/stockApi'
import { analyzeRisksWithLLM } from '@/services/aiService'

const { scanResults } = useAntiQuant()
const analyzing = ref(false)
const progress = ref(0)

const topStocks = computed(() => {
    const q = scanResults.value.qualified || []
    return [...q].sort((a, b) => b.monitorScore - a.monitorScore).slice(0, 10)
})

const startBatchAnalysis = async () => {
    analyzing.value = true
    progress.value = 0
    for (const stock of topStocks.value) {
        stock._aiLoading = true
        stock._aiResult = null
        try {
            const [kline, details] = await Promise.all([
                fetchKlineData(stock.code, 'day'),
                fetchStockDetails(stock.code),
            ])
            const result = await analyzeRisksWithLLM(
                { name: stock.name, code: stock.code, price: stock.price || 0, changePercent: stock.change || 0 },
                details || {},
                kline || [],
                [],
            )
            stock._aiResult = result
        } catch (e) {
            stock._aiResult = { score: 0, riskLevel: '未知', suggestion: '分析失败', summary: e.message }
        } finally {
            stock._aiLoading = false
            progress.value++
        }
    }
    analyzing.value = false
}
</script>

<style scoped>
.aq-ai-anti {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0 0 4px; }
.aq-section-desc { font-size: 13px; color: rgba(255, 255, 255, 0.45); margin: 0 0 12px; }
.aq-ai-controls { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-shrink: 0; }
.aq-btn { padding: 8px 24px; border: none; border-radius: 4px; font-size: 13px; cursor: pointer; font-weight: 600; }
.aq-btn--primary { background: #1890ff; color: #fff; }
.aq-btn--primary:disabled { opacity: 0.5; cursor: not-allowed; }
.aq-ai-hint { font-size: 12px; color: rgba(255, 255, 255, 0.35); }
.aq-ai-cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; flex: 1; min-height: 0; overflow-y: auto; }
.aq-ai-card { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 16px; }
.aq-ai-card-header { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; font-size: 13px; }
.aq-ai-card-rank { color: #52c41a; font-weight: 700; font-family: var(--font-mono); }
.aq-ai-card-name { color: #fff; font-weight: 500; flex: 1; }
.aq-ai-card-code { color: rgba(255, 255, 255, 0.45); font-family: var(--font-mono); font-size: 12px; }
.aq-ai-card-score { color: #ff4d4f; font-family: var(--font-mono); font-weight: 600; }
.aq-ai-card-body { font-size: 12px; }
.aq-ai-card-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }
.aq-ai-label { color: rgba(255, 255, 255, 0.55); }
.aq-ai-value { color: #fff; font-weight: 500; }
.risk-低风险 { color: #52c41a; }
.risk-中风险 { color: #faad14; }
.risk-高风险 { color: #ff4d4f; }
.aq-ai-card-summary { font-size: 12px; color: rgba(255, 255, 255, 0.65); margin: 8px 0 0; line-height: 1.5; }
.aq-ai-card-loading, .aq-ai-card-pending { font-size: 12px; color: rgba(255, 255, 255, 0.35); text-align: center; padding: 16px 0; display: flex; align-items: center; justify-content: center; gap: 8px; }
.aq-spinner { width: 14px; height: 14px; border: 2px solid rgba(24, 144, 255, 0.3); border-top-color: #1890ff; border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
