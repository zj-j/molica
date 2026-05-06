<template>
    <div class="aq-deep">
        <div class="aq-deep-search">
            <input v-model="stockQuery" placeholder="输入代码搜索单股深度分析" class="aq-deep-input" @keyup.enter="searchAndAnalyze" />
            <button class="aq-deep-btn" @click="searchAndAnalyze" :disabled="analyzing">
                {{ analyzing ? '分析中...' : '深度分析' }}
            </button>
        </div>

        <div v-if="!selectedStock && !analyzing" class="aq-deep-empty">
            <p>请输入股票代码，运行深度分析</p>
            <p class="aq-deep-empty-sub">将并行运行量化特征检测、8策略信号、市场环境分析</p>
        </div>

        <div v-if="analyzing" class="aq-deep-loading">
            <div class="aq-loading-spinner"></div>
            <span>正在分析 {{ selectedStock?.name || stockQuery }}...</span>
        </div>

        <div v-if="analysisResult && !analyzing" class="aq-deep-result">
            <h3 class="aq-result-title">
                {{ selectedStock.name }} ({{ selectedStock.code }})
                <span class="aq-result-score" :class="scoreClass">{{ analysisResult.quantScore }}分</span>
            </h3>

            <!-- 量化特征 -->
            <div class="aq-result-section">
                <h4>量化特征检测</h4>
                <div class="aq-result-badge" :class="analysisResult.hasQuant ? 'badge-danger' : 'badge-safe'">
                    {{ analysisResult.hasQuant ? '检测到量化特征' : '无明显量化特征' }}
                </div>
                <p class="aq-result-reason">{{ analysisResult.reason }}</p>
            </div>

            <!-- 策略信号 -->
            <div class="aq-result-section" v-if="analysisResult.strategySignals">
                <h4>策略信号汇总 ({{ analysisResult.activeStrategies?.length || 0 }}/8)</h4>
                <div class="aq-signal-list">
                    <div v-for="sig in analysisResult.strategySignals" :key="sig.source" class="aq-signal-item">
                        <span class="aq-signal-dir" :class="'dir-' + sig.direction">
                            {{ sig.direction === 'BUY' ? '买' : sig.direction === 'SELL' ? '卖' : '中' }}
                        </span>
                        <span class="aq-signal-name">{{ sig.source }}</span>
                        <span class="aq-signal-strength">{{ (sig.strength * 100).toFixed(0) }}%</span>
                    </div>
                </div>
            </div>

            <!-- 市场环境 -->
            <div class="aq-result-section" v-if="analysisResult.regime">
                <h4>市场环境</h4>
                <div class="aq-regime-badge">{{ analysisResult.regime.description }}</div>
                <p class="aq-regime-note">{{ analysisResult.regime.note }}</p>
            </div>

            <!-- AI报告按钮 -->
            <div class="aq-result-section">
                <button class="aq-deep-btn aq-deep-btn--ai" @click="runAiAnalysis" :disabled="aiLoading">
                    {{ aiLoading ? 'AI分析中...' : 'DeepSeek AI 深度报告' }}
                </button>
                <div v-if="aiReport" class="aq-ai-report">
                    <div class="aq-ai-header">
                        <span class="aq-ai-score">{{ aiReport.score }}分</span>
                        <span class="aq-ai-risk" :class="'risk-' + aiReport.riskLevel">{{ aiReport.riskLevel }}</span>
                        <span class="aq-ai-suggestion">{{ aiReport.suggestion }}</span>
                    </div>
                    <p class="aq-ai-summary">{{ aiReport.summary }}</p>
                    <div class="aq-ai-detail" v-if="aiReport.technicalAnalysis">
                        <h5>技术分析</h5>
                        <p>{{ aiReport.technicalAnalysis }}</p>
                    </div>
                    <div class="aq-ai-detail" v-if="aiReport.fundamentalAnalysis">
                        <h5>基本面分析</h5>
                        <p>{{ aiReport.fundamentalAnalysis }}</p>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { searchStocks, fetchKlineData, fetchStockDetails, fetchStockNews } from '@/services/stockApi'
import { analyzeQuant } from '@/services/antiQuantApi'
import { runAllStrategies, analyzeMarketRegime } from '@/strategies/index'
import { analyzeRisksWithLLM } from '@/services/aiService'

const stockQuery = ref('')
const selectedStock = ref(null)
const analyzing = ref(false)
const analysisResult = ref(null)
const aiLoading = ref(false)
const aiReport = ref(null)

const scoreClass = computed(() => {
    if (!analysisResult.value) return ''
    const s = analysisResult.value.quantScore
    if (s >= 70) return 'score-high'
    if (s >= 40) return 'score-mid'
    return 'score-low'
})

const searchAndAnalyze = async () => {
    const q = stockQuery.value.trim()
    if (!q) return
    analyzing.value = true
    analysisResult.value = null
    aiReport.value = null

    try {
        const results = await searchStocks(q)
        if (results.length === 0) { analyzing.value = false; return }
        const stock = results[0]
        selectedStock.value = stock

        const [kline, details] = await Promise.all([
            fetchKlineData(stock.code, 'day'),
            fetchStockDetails(stock.code),
        ])

        const quant = analyzeQuant({
            turnover: details.turnover || 0,
            change: details.changePercent || 0,
            amplitude: 0,
            volume: details.vol || 0,
            ...stock,
        })

        let strategySignals = []
        let activeStrategies = []
        let regime = null

        if (kline.length >= 30) {
            const stratResult = runAllStrategies(kline)
            strategySignals = stratResult.signals
            activeStrategies = stratResult.activeStrategies
            regime = analyzeMarketRegime(kline)
        }

        analysisResult.value = {
            quantScore: quant.score,
            hasQuant: quant.hasQuant,
            reason: quant.reason,
            strategySignals,
            activeStrategies,
            regime,
            kline,
            details,
        }
    } catch (e) {
        console.error('深度分析失败:', e)
    } finally {
        analyzing.value = false
    }
}

const runAiAnalysis = async () => {
    if (!selectedStock.value || !analysisResult.value) return
    aiLoading.value = true
    try {
        const stock = selectedStock.value
        const report = await analyzeRisksWithLLM(
            { name: stock.name, code: stock.code, price: stock.price || 0, changePercent: 0 },
            analysisResult.value.details || {},
            analysisResult.value.kline || [],
            [],
        )
        aiReport.value = report
    } catch (e) {
        console.error('AI分析失败:', e)
    } finally {
        aiLoading.value = false
    }
}
</script>

<style scoped>
.aq-deep {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-deep-search {
    display: flex;
    gap: 12px;
    margin-bottom: 12px;
}
.aq-deep-input {
    flex: 1;
    max-width: 400px;
    padding: 8px 16px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    color: #fff;
    font-size: 13px;
}
.aq-deep-btn {
    padding: 8px 24px;
    background: #52c41a;
    border: none;
    border-radius: 4px;
    color: #000;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}
.aq-deep-btn:disabled { opacity: 0.5; }
.aq-deep-btn--ai {
    background: #1890ff;
    color: #fff;
    margin-top: 8px;
}
.aq-deep-empty, .aq-deep-loading {
    text-align: center;
    padding: 24px 0;
    color: rgba(255, 255, 255, 0.45);
    font-size: 14px;
}
.aq-deep-empty-sub { font-size: 12px; margin-top: 8px; }
.aq-deep-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
}
.aq-loading-spinner {
    width: 20px;
    height: 20px;
    border: 2px solid rgba(82, 196, 26, 0.3);
    border-top-color: #52c41a;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.aq-deep-result {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
}
.aq-result-title {
    font-size: 18px;
    color: #fff;
    margin: 0 0 20px;
    display: flex;
    align-items: center;
    gap: 12px;
}
.aq-result-score {
    font-size: 14px;
    font-family: var(--font-mono);
    padding: 2px 10px;
    border-radius: 4px;
}
.score-high { background: rgba(255, 77, 79, 0.2); color: #ff4d4f; }
.score-mid { background: rgba(250, 173, 20, 0.2); color: #faad14; }
.score-low { background: rgba(82, 196, 26, 0.2); color: #52c41a; }
.aq-result-section {
    background: rgba(0, 0, 0, 0.15);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 8px;
    padding: 12px;
    margin-bottom: 8px;
}
.aq-result-section h4 {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.65);
    margin: 0 0 12px;
}
.aq-result-badge {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    margin-bottom: 8px;
}
.badge-danger { background: rgba(255, 77, 79, 0.15); color: #ff4d4f; }
.badge-safe { background: rgba(82, 196, 26, 0.15); color: #52c41a; }
.aq-result-reason { font-size: 12px; color: rgba(255, 255, 255, 0.55); margin: 0; }
.aq-signal-list {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
}
.aq-signal-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 10px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 4px;
    font-size: 12px;
}
.aq-signal-dir {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 3px;
    font-size: 10px;
    font-weight: 700;
}
.dir-BUY { background: rgba(255, 77, 79, 0.2); color: #ff4d4f; }
.dir-SELL { background: rgba(82, 196, 26, 0.2); color: #52c41a; }
.dir-NEUTRAL { background: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.5); }
.aq-signal-name { flex: 1; color: rgba(255, 255, 255, 0.75); }
.aq-signal-strength { font-family: var(--font-mono); color: rgba(255, 255, 255, 0.55); }
.aq-regime-badge {
    display: inline-block;
    padding: 4px 12px;
    background: rgba(24, 144, 255, 0.15);
    color: #1890ff;
    border-radius: 4px;
    font-size: 12px;
    margin-bottom: 8px;
}
.aq-regime-note { font-size: 12px; color: rgba(255, 255, 255, 0.45); margin: 0; }
.aq-ai-report {
    margin-top: 16px;
    padding: 16px;
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    max-height: calc(100vh - 400px);
    overflow-y: auto;
}
.aq-ai-header {
    display: flex;
    gap: 12px;
    margin-bottom: 12px;
    align-items: center;
}
.aq-ai-score {
    font-size: 24px;
    font-weight: 700;
    color: #52c41a;
    font-family: var(--font-mono);
}
.aq-ai-risk {
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
}
.risk-低风险 { background: rgba(82, 196, 26, 0.15); color: #52c41a; }
.risk-中风险 { background: rgba(250, 173, 20, 0.15); color: #faad14; }
.risk-高风险 { background: rgba(255, 77, 79, 0.15); color: #ff4d4f; }
.aq-ai-suggestion {
    padding: 2px 8px;
    background: rgba(82, 196, 26, 0.1);
    border: 1px solid rgba(82, 196, 26, 0.3);
    border-radius: 4px;
    font-size: 12px;
    color: #52c41a;
}
.aq-ai-summary {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.85);
    line-height: 1.6;
    margin: 0 0 12px;
}
.aq-ai-detail h5 {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.55);
    margin: 12px 0 6px;
}
.aq-ai-detail p {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.65);
    line-height: 1.6;
    margin: 0;
    white-space: pre-line;
}
</style>
