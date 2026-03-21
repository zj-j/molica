<script setup>
import { computed } from 'vue'
import { fmt, asNumber } from '@/utils/format'

const props = defineProps({
    currentStock: { type: Object, default: null },
    marketStatus: { type: String, default: '' },
    t0Signal: { type: Object, default: null },
    aiReport: { type: Object, default: null },
    isAnalyzing: { type: Boolean, default: false },
    supportPrice: { type: Number, default: null },
    pressurePrice: { type: Number, default: null },
    buyScore: { type: Number, default: 50 },
    sellScore: { type: Number, default: 50 },
})

const emit = defineEmits(['refresh'])

function handleRefresh() {
    if (props.isAnalyzing) return
    emit('refresh')
}

const signalLabel = computed(() => {
    if (props.t0Signal?.action && props.t0Signal.action !== 'HOLD') return props.t0Signal.action
    if (props.aiReport?.suggestion) return props.aiReport.suggestion
    return 'WAIT'
})

const signalTone = computed(() => {
    const s = signalLabel.value
    if (/BUY|买|增/.test(s)) return 'long'
    if (/SELL|卖|减/.test(s)) return 'short'
    return 'neutral'
})

const confidencePct = computed(() => {
    const c = props.t0Signal?.confidence
    if (typeof c === 'number' && Number.isFinite(c)) return Math.max(0, Math.min(1, c)) * 100
    const n = asNumber(props.aiReport?.confidence)
    if (n === null) return 0
    return Math.max(0, Math.min(100, n))
})

const explanation = computed(() => {
    if (props.t0Signal?.message) return props.t0Signal.message
    if (props.aiReport?.summary) return props.aiReport.summary
    return '暂无信号解释。建议先运行一次风险扫描。'
})

const riskScore = computed(() => {
    const r = props.aiReport
    if (!r) return null
    const n = asNumber(r.riskScore ?? r.score)
    return n !== null ? Math.max(0, Math.min(100, Math.round(n))) : null
})

const supportPrice = computed(() => props.supportPrice)

const pressurePrice = computed(() => props.pressurePrice)

const actionAdvice = computed(() => {
    const actionMap = { BUY: '买入', SELL: '卖出', HOLD: '观望', WAIT: '观望' }
    const raw = props.t0Signal?.action || ''
    let label = actionMap[raw.toUpperCase()] || ''
    if (!label && props.aiReport?.suggestion) {
        const s = props.aiReport.suggestion
        if (/买|BUY|增/i.test(s)) label = '买入'
        else if (/卖|SELL|减/i.test(s)) label = '卖出'
        else label = '观望'
    }
    if (!label) label = '观望'

    let tone = 'neutral'
    if (label === '买入') tone = 'long'
    else if (label === '卖出') tone = 'short'

    const reason = (props.t0Signal?.message || props.aiReport?.summary || '暂无详细分析，请刷新获取最新建议').slice(0, 40)
    return { label, tone, reason }
})

const signalTypeBadge = computed(() => {
    const typeMap = {
        bayesian: '贝叶斯共振', weak: '弱信号', neutral: '中性',
        suspended: '停牌', closed: '休市',
    }
    const t = (props.t0Signal?.type || '').toLowerCase()
    return typeMap[t] || '中性'
})

const regimeExplanation = computed(() => {
    const r = props.t0Signal?.regime
    if (!r) return ''
    const map = {
        TRENDING: '趋势市：MACD/趋势策略权重增强，箱体/BOLL权重降低',
        RANGING: '震荡市：BOLL/KDJ/箱体权重增强，MACD/趋势权重降低',
        NEUTRAL: '中性市：各策略权重均衡',
    }
    return map[r] || ''
})
</script>

<template>
    <header class="rp__header m-panel m-panel--strong">
        <div class="rp__title">
            <div class="m-title">研究终端</div>
            <div class="m-subtle">Signal &amp; Risk</div>
        </div>
        <div class="rp__meta">
            <button
                class="rp__refreshBtn"
                :class="{ 'is-spinning': isAnalyzing }"
                :disabled="isAnalyzing"
                @click="handleRefresh"
                title="刷新数据"
            >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <polyline points="1 20 1 14 7 14"></polyline>
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                </svg>
            </button>
            <div class="rp__chip">{{ marketStatus || 'OFFLINE' }}</div>
            <div class="rp__chip" v-if="currentStock">{{ currentStock.code }}</div>
        </div>
    </header>

    <div class="rp__card m-panel">
        <!-- 信号 + 置信度（紧凑单行） -->
        <div class="rp__signalRow">
            <div class="rp__sigLabel" :data-tone="signalTone">{{ signalLabel }}</div>
            <div class="rp__confInline">
                <span class="rp__confText">Confidence</span>
                <div class="rp__bar">
                    <div class="rp__barFill" :style="{ width: confidencePct + '%' }"></div>
                </div>
                <span class="rp__confVal">{{ Math.round(confidencePct) }}%</span>
            </div>
        </div>
        <div class="rp__sigExplain">{{ explanation }}</div>

        <div class="m-divider" style="margin: 10px 0"></div>

        <!-- 操作建议 -->
        <div class="rp__block">
            <div class="rp__blockTitle">操作建议</div>
            <div class="rp__adviceRow">
                <span class="rp__actionPill" :data-tone="actionAdvice.tone">{{ actionAdvice.label }}</span>
                <span class="rp__typeBadge">{{ signalTypeBadge }}</span>
            </div>
            <div class="rp__adviceReason">{{ actionAdvice.reason }}</div>
            <div class="rp__tugWar">
                <span class="rp__tugLabel rp__tugLabel--buy">买 {{ buyScore }}%</span>
                <div class="rp__tugTrack">
                    <div class="rp__tugFill rp__tugFill--buy" :style="{ width: buyScore + '%' }"></div>
                    <div class="rp__tugFill rp__tugFill--sell" :style="{ width: sellScore + '%' }"></div>
                </div>
                <span class="rp__tugLabel rp__tugLabel--sell">卖 {{ sellScore }}%</span>
            </div>
            <div class="rp__regimeContext" v-if="regimeExplanation">{{ regimeExplanation }}</div>
        </div>

        <div class="m-divider" style="margin: 10px 0"></div>

        <!-- 风险评分 + 支撑/压力 -->
        <div class="rp__riskRow">
            <div class="rp__riskScore" v-if="riskScore != null">
                <span class="rp__riskLabel">风险评分</span>
                <span class="rp__riskVal" :data-level="riskScore >= 70 ? 'high' : riskScore >= 40 ? 'mid' : 'low'">{{ riskScore }}<small>/100</small></span>
            </div>
            <div class="rp__riskScore" v-else>
                <span class="rp__riskLabel">风险评分</span>
                <span class="rp__riskVal rp__riskVal--empty">--</span>
            </div>
            <div class="rp__priceLevels">
                <div class="rp__priceTag">
                    <span class="rp__priceK">支撑</span>
                    <span class="rp__priceV rp__priceV--support">{{ supportPrice != null ? fmt(supportPrice) : '--' }}</span>
                </div>
                <span class="rp__priceSep">|</span>
                <div class="rp__priceTag">
                    <span class="rp__priceK">压力</span>
                    <span class="rp__priceV rp__priceV--pressure">{{ pressurePrice != null ? fmt(pressurePrice) : '--' }}</span>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.rp__header {
    padding: 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.rp__meta {
    display: flex;
    gap: 8px;
    align-items: center;
}

.rp__refreshBtn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: rgba(10, 16, 22, 0.35);
    color: var(--text-2);
    cursor: pointer;
    transition: color 0.2s, border-color 0.2s, background 0.2s;
}

.rp__refreshBtn:hover {
    color: var(--text-1);
    border-color: rgba(67, 214, 255, 0.45);
    background: rgba(67, 214, 255, 0.08);
}

.rp__refreshBtn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.rp__refreshBtn.is-spinning svg {
    animation: rp-spin 0.8s linear infinite;
}

@keyframes rp-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
}

.rp__chip {
    font-family: var(--font-mono);
    font-size: 11px;
    padding: 4px 8px;
    border-radius: 999px;
    border: 1px solid var(--border);
    color: var(--text-2);
    background: rgba(10, 16, 22, 0.35);
}

.rp__card {
    padding: 12px;
}

.rp__signalRow {
    display: flex;
    align-items: center;
    gap: 16px;
}

.rp__sigLabel {
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 1px;
    color: var(--text-1);
    flex-shrink: 0;
}

.rp__sigLabel[data-tone="long"] {
    color: var(--success);
    text-shadow: 0 0 16px rgba(62, 226, 143, 0.18);
}

.rp__sigLabel[data-tone="short"] {
    color: var(--danger);
    text-shadow: 0 0 16px rgba(255, 84, 104, 0.18);
}

.rp__confInline {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
}

.rp__confText {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-3);
    flex-shrink: 0;
}

.rp__bar {
    flex: 1;
    height: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
    min-width: 40px;
}

.rp__barFill {
    height: 100%;
    background: linear-gradient(90deg, rgba(67, 214, 255, 0.65), rgba(180, 107, 255, 0.75));
    box-shadow: 0 0 12px rgba(67, 214, 255, 0.18);
}

.rp__confVal {
    font-family: var(--font-mono);
    color: var(--text-2);
    font-size: 11px;
    flex-shrink: 0;
}

.rp__sigExplain {
    margin-top: 6px;
    color: var(--text-2);
    line-height: 1.35;
    font-size: 12px;
}

/* 风险评分 + 支撑/压力行 */
.rp__riskRow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
}

.rp__riskScore {
    display: flex;
    align-items: center;
    gap: 8px;
}

.rp__riskLabel {
    font-size: 12px;
    color: var(--text-3);
}

.rp__riskVal {
    font-family: var(--font-mono);
    font-size: 16px;
    font-weight: 700;
    color: var(--text-1);
}

.rp__riskVal small {
    font-size: 11px;
    font-weight: 400;
    color: var(--text-3);
}

.rp__riskVal[data-level="low"] { color: var(--success); }
.rp__riskVal[data-level="mid"] { color: var(--warning, #f0b429); }
.rp__riskVal[data-level="high"] { color: var(--danger); }
.rp__riskVal--empty { color: var(--text-3); }

.rp__priceLevels {
    display: flex;
    align-items: center;
    gap: 10px;
}

.rp__priceTag {
    display: flex;
    align-items: center;
    gap: 4px;
}

.rp__priceK {
    font-size: 11px;
    color: var(--text-3);
}

.rp__priceV {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
}

.rp__priceV--support { color: var(--success); }
.rp__priceV--pressure { color: var(--danger); }

.rp__priceSep {
    color: var(--text-3);
    opacity: 0.4;
}

.rp__blockTitle {
    font-size: 11px;
    color: var(--text-3);
    margin-bottom: 8px;
    text-transform: uppercase;
    letter-spacing: 1px;
}

/* 操作建议 */
.rp__adviceRow {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
}

.rp__actionPill {
    display: inline-block;
    font-size: 13px;
    font-weight: 700;
    padding: 4px 14px;
    border-radius: 999px;
    letter-spacing: 0.5px;
    color: #fff;
    background: linear-gradient(135deg, rgba(120, 120, 140, 0.5), rgba(80, 80, 100, 0.6));
    box-shadow: 0 0 8px rgba(120, 120, 140, 0.15);
    border: 1px solid rgba(255, 255, 255, 0.08);
}

.rp__actionPill[data-tone="long"] {
    background: linear-gradient(135deg, rgba(62, 226, 143, 0.45), rgba(34, 180, 110, 0.6));
    box-shadow: 0 0 12px rgba(62, 226, 143, 0.25);
    border-color: rgba(62, 226, 143, 0.3);
}

.rp__actionPill[data-tone="short"] {
    background: linear-gradient(135deg, rgba(255, 84, 104, 0.45), rgba(200, 50, 70, 0.6));
    box-shadow: 0 0 12px rgba(255, 84, 104, 0.25);
    border-color: rgba(255, 84, 104, 0.3);
}

.rp__typeBadge {
    font-size: 10px;
    padding: 2px 8px;
    border-radius: 4px;
    background: rgba(67, 214, 255, 0.12);
    color: rgba(67, 214, 255, 0.85);
    border: 1px solid rgba(67, 214, 255, 0.2);
    letter-spacing: 0.5px;
}

.rp__adviceReason {
    font-size: 12px;
    color: var(--text-2);
    line-height: 1.35;
    margin-bottom: 8px;
}

.rp__tugWar {
    display: flex;
    align-items: center;
    gap: 8px;
}

.rp__tugLabel {
    font-family: var(--font-mono);
    font-size: 11px;
    flex-shrink: 0;
    min-width: 42px;
}

.rp__tugLabel--buy { color: var(--success); text-align: right; }
.rp__tugLabel--sell { color: var(--danger); text-align: left; }

.rp__tugTrack {
    flex: 1;
    height: 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.06);
    display: flex;
    overflow: hidden;
}

.rp__tugFill {
    height: 100%;
    transition: width 0.3s ease;
}

.rp__tugFill--buy {
    background: linear-gradient(90deg, rgba(62, 226, 143, 0.7), rgba(62, 226, 143, 0.45));
}

.rp__tugFill--sell {
    background: linear-gradient(90deg, rgba(255, 84, 104, 0.45), rgba(255, 84, 104, 0.7));
}

/* Regime 权重说明 */
.rp__regimeContext {
    margin-top: 6px;
    font-size: 10px;
    color: var(--text-3);
    line-height: 1.4;
    padding: 4px 8px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.05);
}

@media (max-width: 920px) {
    .rp__signalRow {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
    }
    .rp__riskRow {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
    }
    .rp__adviceRow {
        flex-wrap: wrap;
    }
}
</style>
