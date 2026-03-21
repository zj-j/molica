<script setup>
import { computed } from 'vue'

const props = defineProps({
    t0Signal: { type: Object, default: null },
    aiReport: { type: Object, default: null },
    klineData: { type: Array, default: () => [] },
    buyScore: { type: Number, default: 50 },
    sellScore: { type: Number, default: 50 },
    volTrendInfo: { type: Object, default: null },
})

const regimeInfo = computed(() => {
    const meta = props.t0Signal?.strategyMeta?.trendClassifier
    if (meta && meta.trendStatus) {
        const map = {
            STRONG_BULL: { label: '强势多头', icon: '⬆', cls: 'regime--strong-bull' },
            BULL: { label: '多头', icon: '↑', cls: 'regime--bull' },
            WEAK_BULL: { label: '弱多头', icon: '↗', cls: 'regime--weak-bull' },
            CONSOLIDATION: { label: '盘整', icon: '↔', cls: 'regime--range' },
            WEAK_BEAR: { label: '弱空头', icon: '↘', cls: 'regime--weak-bear' },
            BEAR: { label: '空头', icon: '↓', cls: 'regime--bear' },
            STRONG_BEAR: { label: '强势空头', icon: '⬇', cls: 'regime--strong-bear' },
        }
        return map[meta.trendStatus] || { label: '盘整', icon: '↔', cls: 'regime--range' }
    }
    const r = (props.t0Signal?.regime || '').toUpperCase()
    if (r === 'TRENDING') return { label: '趋势', icon: '↑', cls: 'regime--trend' }
    if (r === 'RANGING') return { label: '震荡', icon: '↔', cls: 'regime--range' }
    return { label: '中性', icon: '—', cls: 'regime--neutral' }
})

const trendDirection = computed(() => {
    const diff = props.buyScore - props.sellScore
    if (diff > 5) return { label: '偏多', icon: '▲', cls: 'trend--up' }
    if (diff < -5) return { label: '偏空', icon: '▼', cls: 'trend--down' }
    return { label: '平衡', icon: '◆', cls: 'trend--flat' }
})

const biasInfo = computed(() => {
    const meta = props.t0Signal?.strategyMeta?.trendClassifier
    if (!meta) return null
    const bias = meta.biasMA5
    let level = 'safe'
    if (Math.abs(bias) > 5) level = 'danger'
    else if (Math.abs(bias) > 2) level = 'warn'
    return { value: bias.toFixed(1), level }
})

const atrDisplay = computed(() => {
    const v = props.t0Signal?.atr
    const n = typeof v === 'number' && Number.isFinite(v) ? v : null
    if (n == null) return { value: '--', level: '' }
    const level = n >= 2 ? '高' : n >= 1 ? '中' : '低'
    return { value: n.toFixed(2), level }
})

const trendStrength = computed(() => {
    const meta = props.t0Signal?.strategyMeta?.trendClassifier
    if (!meta || meta.trendStrength == null) return null
    return Math.max(-1, Math.min(1, meta.trendStrength))
})

</script>

<template>
    <div class="rp__block">
        <div class="rp__blockTitle">趋势预测</div>
        <div class="rp__trendRow">
            <span class="rp__regimeBadge" :class="regimeInfo.cls">{{ regimeInfo.label }} {{ regimeInfo.icon }}</span>
            <span class="rp__trendArrow" :class="trendDirection.cls">{{ trendDirection.icon }} {{ trendDirection.label }}</span>
            <span v-if="biasInfo" class="rp__biasBadge" :data-level="biasInfo.level">乖离 {{ biasInfo.value }}%</span>
            <span class="rp__atrTag">ATR <strong>{{ atrDisplay.value }}</strong><template v-if="atrDisplay.level"> · {{ atrDisplay.level }}</template></span>
        </div>
        <div class="rp__strengthRow" v-if="trendStrength != null">
            <span class="rp__strengthLabel">趋势强度</span>
            <div class="rp__strengthTrack">
                <div class="rp__strengthCenter"></div>
                <div v-if="trendStrength >= 0" class="rp__strengthFill rp__strengthFill--bull" :style="{ width: (trendStrength * 50) + '%', left: '50%' }"></div>
                <div v-else class="rp__strengthFill rp__strengthFill--bear" :style="{ width: (Math.abs(trendStrength) * 50) + '%', right: '50%' }"></div>
            </div>
            <span class="rp__strengthVal">{{ trendStrength > 0 ? '+' : '' }}{{ (trendStrength * 100).toFixed(0) }}%</span>
        </div>
        <div class="rp__volTrendRow" v-if="volTrendInfo">
            <span class="rp__volTrendBadge" :class="volTrendInfo.cls">{{ volTrendInfo.label }}</span>
        </div>
        <div class="rp__probBars">
            <div class="rp__probRow">
                <span class="rp__probLabel">买入概率</span>
                <div class="rp__probTrack">
                    <div class="rp__probFill rp__probFill--buy" :style="{ width: buyScore + '%' }"></div>
                </div>
                <span class="rp__probVal rp__probVal--buy">{{ buyScore }}%</span>
            </div>
            <div class="rp__probRow">
                <span class="rp__probLabel">卖出概率</span>
                <div class="rp__probTrack">
                    <div class="rp__probFill rp__probFill--sell" :style="{ width: sellScore + '%' }"></div>
                </div>
                <span class="rp__probVal rp__probVal--sell">{{ sellScore }}%</span>
            </div>
        </div>
    </div>
</template>

<style scoped>
.rp__blockTitle {
    font-size: 11px;
    color: var(--text-3);
    margin-bottom: 8px;
    text-transform: uppercase;
    letter-spacing: 1px;
}

/* 趋势预测 */
.rp__trendRow {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
}

.rp__regimeBadge {
    font-size: 11px;
    font-weight: 600;
    padding: 3px 10px;
    border-radius: 6px;
    letter-spacing: 0.5px;
}

.regime--trend {
    background: rgba(67, 214, 255, 0.12);
    color: rgba(67, 214, 255, 0.9);
    border: 1px solid rgba(67, 214, 255, 0.2);
}

.regime--range {
    background: rgba(240, 180, 41, 0.12);
    color: rgba(240, 180, 41, 0.9);
    border: 1px solid rgba(240, 180, 41, 0.2);
}

.regime--neutral {
    background: rgba(255, 255, 255, 0.06);
    color: var(--text-3);
    border: 1px solid rgba(255, 255, 255, 0.08);
}

/* 7级趋势徽章 */
.regime--strong-bull {
    background: rgba(62, 226, 143, 0.2);
    color: rgba(62, 226, 143, 1);
    border: 1px solid rgba(62, 226, 143, 0.35);
}
.regime--bull {
    background: rgba(62, 226, 143, 0.12);
    color: rgba(62, 226, 143, 0.9);
    border: 1px solid rgba(62, 226, 143, 0.2);
}
.regime--weak-bull {
    background: rgba(67, 214, 255, 0.1);
    color: rgba(67, 214, 255, 0.85);
    border: 1px solid rgba(67, 214, 255, 0.18);
}
.regime--weak-bear {
    background: rgba(240, 180, 41, 0.1);
    color: rgba(240, 180, 41, 0.85);
    border: 1px solid rgba(240, 180, 41, 0.18);
}
.regime--bear {
    background: rgba(255, 84, 104, 0.12);
    color: rgba(255, 84, 104, 0.9);
    border: 1px solid rgba(255, 84, 104, 0.2);
}
.regime--strong-bear {
    background: rgba(255, 84, 104, 0.2);
    color: rgba(255, 84, 104, 1);
    border: 1px solid rgba(255, 84, 104, 0.35);
}

.rp__trendArrow {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.5px;
}

.trend--up {
    color: var(--success);
    text-shadow: 0 0 10px rgba(62, 226, 143, 0.4);
}

.trend--down {
    color: var(--danger);
    text-shadow: 0 0 10px rgba(255, 84, 104, 0.4);
}

.trend--flat {
    color: var(--text-3);
    text-shadow: 0 0 6px rgba(255, 255, 255, 0.1);
}

/* 乖离率徽章 */
.rp__biasBadge {
    font-family: var(--font-mono);
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 4px;
    letter-spacing: 0.3px;
}
.rp__biasBadge[data-level="safe"] {
    background: rgba(62, 226, 143, 0.1);
    color: rgba(62, 226, 143, 0.9);
    border: 1px solid rgba(62, 226, 143, 0.18);
}
.rp__biasBadge[data-level="warn"] {
    background: rgba(240, 180, 41, 0.1);
    color: rgba(240, 180, 41, 0.9);
    border: 1px solid rgba(240, 180, 41, 0.18);
}
.rp__biasBadge[data-level="danger"] {
    background: rgba(255, 84, 104, 0.15);
    color: rgba(255, 84, 104, 0.95);
    border: 1px solid rgba(255, 84, 104, 0.25);
}

.rp__atrTag {
    margin-left: auto;
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-3);
}

.rp__atrTag strong {
    color: var(--text-2);
    font-weight: 600;
}

/* 趋势强度条 */
.rp__strengthRow {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
}
.rp__strengthLabel {
    font-size: 11px;
    color: var(--text-3);
    flex-shrink: 0;
    min-width: 56px;
}
.rp__strengthTrack {
    flex: 1;
    height: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    position: relative;
    overflow: hidden;
}
.rp__strengthCenter {
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 1px;
    background: rgba(255, 255, 255, 0.2);
}
.rp__strengthFill {
    position: absolute;
    top: 0;
    height: 100%;
    transition: width 0.3s ease;
}
.rp__strengthFill--bull {
    background: linear-gradient(90deg, rgba(62, 226, 143, 0.5), rgba(62, 226, 143, 0.85));
    border-radius: 0 999px 999px 0;
}
.rp__strengthFill--bear {
    background: linear-gradient(270deg, rgba(255, 84, 104, 0.5), rgba(255, 84, 104, 0.85));
    border-radius: 999px 0 0 999px;
}
.rp__strengthVal {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-2);
    flex-shrink: 0;
    min-width: 36px;
    text-align: right;
}

/* 量能趋势 */
.rp__volTrendRow {
    margin-bottom: 6px;
}
.rp__volTrendBadge {
    font-size: 10px;
    padding: 2px 8px;
    border-radius: 4px;
    letter-spacing: 0.3px;
}
.vol--rising {
    background: rgba(255, 84, 104, 0.12);
    color: rgba(255, 84, 104, 0.9);
    border: 1px solid rgba(255, 84, 104, 0.2);
}
.vol--falling {
    background: rgba(62, 226, 143, 0.1);
    color: rgba(62, 226, 143, 0.9);
    border: 1px solid rgba(62, 226, 143, 0.18);
}
.vol--flat {
    background: rgba(255, 255, 255, 0.06);
    color: var(--text-3);
    border: 1px solid rgba(255, 255, 255, 0.08);
}

/* 概率条 */
.rp__probBars {
    display: grid;
    gap: 6px;
}

.rp__probRow {
    display: grid;
    grid-template-columns: 56px 1fr 40px;
    gap: 8px;
    align-items: center;
}

.rp__probLabel {
    font-size: 11px;
    color: var(--text-3);
}

.rp__probTrack {
    height: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
}

.rp__probFill {
    height: 100%;
    transition: width 0.3s ease;
}

.rp__probFill--buy {
    background: linear-gradient(90deg, rgba(62, 226, 143, 0.6), rgba(62, 226, 143, 0.85));
}

.rp__probFill--sell {
    background: linear-gradient(90deg, rgba(255, 84, 104, 0.6), rgba(255, 84, 104, 0.85));
}

.rp__probVal {
    font-family: var(--font-mono);
    font-size: 11px;
    text-align: right;
}

.rp__probVal--buy { color: var(--success); }
.rp__probVal--sell { color: var(--danger); }

@media (max-width: 920px) {
    .rp__trendRow {
        flex-wrap: wrap;
        gap: 6px;
    }
}
</style>
