<script setup>
import { ref, computed, onMounted } from 'vue'
import { STRATEGY_REGISTRY, applyUserConfig, analyzeMarketRegime } from '@/strategies'
import { useMarketData } from '@/composables/useMarketData'

const { klineData } = useMarketData()

const STORAGE_KEY = 'MOLICA_STRATEGY_CONFIG'

const ICON_MAP = {
    trendClassifier: '➡️', volumePatterns: '📈', candlestick: '📊',
    boxOscillation: '📦', chanTheory: '🔗', elliottWave: '🌊',
    sentimentCycle: '🎭', dragonHead: '🐉',
}

const DESC_MAP = {
    trendClassifier: '多均线排列 + ADX 趋势强度分级',
    volumePatterns: '放量突破关键均线/前高',
    candlestick: 'K线形态识别与 MACD 背离检测',
    boxOscillation: '识别价格箱体区间的突破/回落',
    chanTheory: '基于缠论的分型、笔段、中枢分析',
    elliottWave: '基于 Elliott 波浪的趋势/调整浪识别',
    sentimentCycle: '基于成交量/振幅的市场情绪判断',
    dragonHead: '连板量价关系与龙头股特征识别',
}

const STRATEGIES = Object.entries(STRATEGY_REGISTRY).map(([id, config]) => ({
    id, name: config.name, desc: DESC_MAP[id] || '', icon: ICON_MAP[id] || '⚙️',
}))

const strategyConfig = ref({})

const loadConfig = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw) strategyConfig.value = JSON.parse(raw)
    } catch { /* ignore */ }
    for (const s of STRATEGIES) {
        if (!strategyConfig.value[s.id]) {
            strategyConfig.value = { ...strategyConfig.value, [s.id]: { enabled: true } }
        }
    }
}

const saveConfig = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(strategyConfig.value)) } catch { /* ignore */ }
    applyUserConfig()
}

const toggleStrategy = (id) => {
    const current = strategyConfig.value[id]
    strategyConfig.value = { ...strategyConfig.value, [id]: { ...current, enabled: !current.enabled } }
    saveConfig()
}

const enabledCount = computed(() =>
    STRATEGIES.filter(s => strategyConfig.value[s.id]?.enabled).length
)

// --- 市场环境分析（只读建议）---
const regimeAnalysis = ref(null)
const analyzing = ref(false)

const runAnalysis = () => {
    if (!klineData.value || klineData.value.length < 30) {
        regimeAnalysis.value = { description: '请先在终端页面选择一只股票（需至少30根K线）', suggestions: [] }
        return
    }
    analyzing.value = true
    try {
        regimeAnalysis.value = analyzeMarketRegime(klineData.value)
    } finally {
        analyzing.value = false
    }
}

// 获取某策略的适配度建议
const getSuitability = (id) => {
    if (!regimeAnalysis.value?.suggestions) return null
    return regimeAnalysis.value.suggestions.find(s => s.id === id)
}

onMounted(loadConfig)
</script>

<template>
    <div class="strategies">
        <header class="st-header">
            <div class="st-header-top">
                <div>
                    <h2 class="st-title">策略管理</h2>
                    <p class="st-desc">启用/禁用策略 · 信号权重由引擎根据市场环境自动调整 · 已启用 {{ enabledCount }}/{{ STRATEGIES.length }}</p>
                </div>
                <button class="analyze-btn" :disabled="analyzing" @click="runAnalysis">
                    {{ analyzing ? '分析中...' : '🔬 环境分析' }}
                </button>
            </div>

            <!-- 环境分析结果 -->
            <div v-if="regimeAnalysis" class="regime-panel">
                <div class="regime-desc">{{ regimeAnalysis.description }}</div>
                <div v-if="regimeAnalysis.regime && regimeAnalysis.regime !== 'UNKNOWN'" class="regime-tags">
                    <span class="rtag" :class="'rtag--' + regimeAnalysis.regime.toLowerCase()">
                        {{ { TRENDING: '趋势', RANGING: '震荡', VOLATILE: '高波动', NEUTRAL: '中性' }[regimeAnalysis.regime] }}
                    </span>
                    <span class="rtag">ADX {{ regimeAnalysis.adx?.toFixed(1) }}</span>
                    <span class="rtag">波动 {{ regimeAnalysis.atrPercent?.toFixed(1) }}%</span>
                    <span class="rtag">量比 {{ regimeAnalysis.volRatio?.toFixed(1) }}</span>
                </div>
                <div v-if="regimeAnalysis.note" class="regime-note">{{ regimeAnalysis.note }}</div>
            </div>
        </header>

        <div class="strategy-grid">
            <div v-for="s in STRATEGIES" :key="s.id"
                 class="strategy-card"
                 :class="{
                     disabled: !strategyConfig[s.id]?.enabled,
                     'is-core': getSuitability(s.id)?.isCore && strategyConfig[s.id]?.enabled,
                     'is-weak': getSuitability(s.id)?.isWeak && strategyConfig[s.id]?.enabled,
                 }">
                <div class="card-header">
                    <span class="card-icon">{{ s.icon }}</span>
                    <div class="card-info">
                        <h3 class="card-name">{{ s.name }}</h3>
                        <p class="card-desc">{{ s.desc }}</p>
                    </div>
                    <button class="toggle-btn" :class="{ on: strategyConfig[s.id]?.enabled }" @click="toggleStrategy(s.id)">
                        {{ strategyConfig[s.id]?.enabled ? 'ON' : 'OFF' }}
                    </button>
                </div>
                <!-- 适配度建议 -->
                <div v-if="getSuitability(s.id)" class="card-suitability" :class="{
                    'suit-core': getSuitability(s.id).isCore,
                    'suit-weak': getSuitability(s.id).isWeak,
                }">
                    {{ getSuitability(s.id).suitability }}
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.strategies {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 24px;
    gap: 16px;
    overflow-y: auto;
    color: var(--text-2);
    font-family: var(--font-ui);
}

.st-header { padding-bottom: 12px; border-bottom: 1px solid var(--border); flex-shrink: 0; }
.st-header-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.st-title { margin: 0 0 4px; font-size: 20px; font-weight: 600; color: var(--text-1); }
.st-desc { margin: 0; font-size: 12px; color: var(--text-3); }

.analyze-btn {
    padding: 8px 18px;
    background: rgba(67, 214, 255, 0.12);
    border: 1px solid var(--accent);
    color: var(--accent);
    font-size: 13px; font-family: inherit; font-weight: 600;
    cursor: pointer; border-radius: 6px; transition: all 0.15s;
    white-space: nowrap; flex-shrink: 0;
}
.analyze-btn:hover:not(:disabled) { background: rgba(67, 214, 255, 0.22); }
.analyze-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* 环境分析面板 */
.regime-panel {
    margin-top: 10px;
    padding: 10px 14px;
    background: rgba(67, 214, 255, 0.04);
    border: 1px solid rgba(67, 214, 255, 0.12);
    border-radius: 6px;
}
.regime-desc { font-size: 12px; color: var(--text-2); }
.regime-tags { display: flex; gap: 8px; margin-top: 6px; flex-wrap: wrap; }
.rtag {
    font-size: 11px; padding: 2px 8px; border-radius: 4px;
    background: rgba(255,255,255,0.06); color: var(--text-3); border: 1px solid var(--border);
    font-family: var(--font-mono);
}
.rtag--trending { background: rgba(82, 196, 26, 0.12); color: #52c41a; border-color: rgba(82, 196, 26, 0.3); }
.rtag--ranging { background: rgba(250, 173, 20, 0.12); color: #faad14; border-color: rgba(250, 173, 20, 0.3); }
.rtag--volatile { background: rgba(255, 77, 79, 0.12); color: #ff4d4f; border-color: rgba(255, 77, 79, 0.3); }
.rtag--neutral { background: rgba(67, 214, 255, 0.08); color: var(--accent); border-color: rgba(67, 214, 255, 0.2); }
.regime-note { margin-top: 8px; font-size: 11px; color: var(--accent); opacity: 0.8; font-style: italic; }

/* 策略卡片 */
.strategy-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 14px;
}
.strategy-card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    padding: 16px;
    transition: all 0.2s;
}
.strategy-card:hover { border-color: rgba(67, 214, 255, 0.3); }
.strategy-card.disabled { opacity: 0.45; }
.strategy-card.is-core { border-color: rgba(82, 196, 26, 0.4); }
.strategy-card.is-weak { border-color: rgba(255, 77, 79, 0.25); }

.card-header { display: flex; align-items: flex-start; gap: 12px; }
.card-icon { font-size: 24px; flex-shrink: 0; margin-top: 2px; }
.card-info { flex: 1; min-width: 0; }
.card-name { margin: 0; font-size: 14px; font-weight: 600; color: var(--text-1); }
.card-desc { margin: 4px 0 0; font-size: 11px; color: var(--text-3); line-height: 1.4; }

.toggle-btn {
    padding: 4px 12px; border-radius: 12px;
    font-size: 11px; font-weight: 700; letter-spacing: 0.5px;
    cursor: pointer; transition: all 0.2s; flex-shrink: 0;
    border: 1px solid var(--border); background: rgba(0,0,0,0.3); color: var(--text-3);
}
.toggle-btn.on {
    background: rgba(67, 214, 255, 0.15);
    border-color: var(--accent);
    color: var(--accent);
}

/* 适配度建议 */
.card-suitability {
    margin-top: 10px;
    padding: 6px 10px;
    font-size: 11px;
    border-radius: 4px;
    background: rgba(255,255,255,0.03);
    color: var(--text-3);
    border-left: 3px solid var(--border);
}
.card-suitability.suit-core {
    background: rgba(82, 196, 26, 0.06);
    color: #52c41a;
    border-left-color: #52c41a;
}
.card-suitability.suit-weak {
    background: rgba(255, 77, 79, 0.06);
    color: #ff4d4f;
    border-left-color: #ff4d4f;
}
</style>
