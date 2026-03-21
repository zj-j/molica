<script setup>
import { computed } from 'vue'
import { fmt, asNumber } from '@/utils/format'
import RpSignalHeader from './rp/RpSignalHeader.vue'
import RpTrendForecast from './rp/RpTrendForecast.vue'
import RpSentimentCycle from './rp/RpSentimentCycle.vue'
import RpSignalComposition from './rp/RpSignalComposition.vue'
import RpStructureAnalysis from './rp/RpStructureAnalysis.vue'
import RpDragonHead from './rp/RpDragonHead.vue'

const props = defineProps({
    currentStock: { type: Object, default: null },
    marketStatus: { type: String, default: '' },
    t0Signal: { type: Object, default: null },
    aiReport: { type: Object, default: null },
    klineData: { type: Array, default: () => [] },
    isAnalyzing: { type: Boolean, default: false },
})

const emit = defineEmits(['refresh'])

// ── K 线关键位（60根窗口） ──
function toOHLC(row) {
    if (!row) return null
    if (Array.isArray(row)) {
        const close = asNumber(row[2])
        const low = asNumber(row[3])
        const high = asNumber(row[4])
        if (high == null || low == null || close == null) return null
        return { high, low, close }
    }
    if (typeof row !== 'object') return null
    const high = asNumber(row.high ?? row.h)
    const low = asNumber(row.low ?? row.l)
    const close = asNumber(row.close ?? row.c)
    if (high == null || low == null || close == null) return null
    return { high, low, close }
}

// ── 最新收盘价 ──
const lastPrice = computed(() => {
    const rows = Array.isArray(props.klineData) ? props.klineData : []
    if (rows.length === 0) return null
    const lastRow = rows[rows.length - 1]
    const ohlc = toOHLC(lastRow)
    return ohlc ? ohlc.close : null
})

// ── 狙击点位 ──
const supportPrice = computed(() => asNumber(props.aiReport?.supportPrice))

const pressurePrice = computed(() => asNumber(props.aiReport?.pressurePrice))

const sniperLevels = computed(() => {
    const ai = props.aiReport
    const sig = props.t0Signal
    const meta = sig?.strategyMeta
    const last = lastPrice.value
    const atr = sig?.atr

    // Strategy-derived prices
    const boxSupport = meta?.boxOscillation?.support
    const boxResistance = meta?.boxOscillation?.resistance
    const hubLow = meta?.chanTheory?.lastHub?.low
    const fibTarget = meta?.elliottWave?.fibonacci?.wave3Target162

    // 理想买入: AI → 箱体支撑+buffer → 缠论中枢低 → ATR
    const ideal = asNumber(ai?.idealBuyPrice)
        ?? (boxSupport != null ? boxSupport * 1.005 : null)
        ?? (hubLow != null ? hubLow : null)
        ?? (last != null && atr ? last - 0.3 * atr : null)

    // 二次买入: AI → ideal-ATR
    const second = asNumber(ai?.secondBuyPrice)
        ?? (ideal != null && atr ? ideal - 0.5 * atr : null)

    // 止损价位: AI → 信号止损 → 箱体支撑-buffer → ATR
    const stop = asNumber(ai?.stopLoss)
        ?? (sig?.stopPrice != null ? sig.stopPrice : null)
        ?? (boxSupport != null && atr ? boxSupport - 0.5 * atr : null)
        ?? (last != null && atr ? last - 1.5 * atr : null)

    // 止盈目标: AI → 箱体阻力 → 斐波那契目标 → 压力位
    const profit = asNumber(ai?.takeProfit)
        ?? (boxResistance != null ? boxResistance : null)
        ?? (fibTarget != null ? fibTarget : null)
        ?? (pressurePrice.value != null ? pressurePrice.value : null)

    let rrRatio = null
    if (ideal != null && stop != null && profit != null && ideal > stop) {
        const risk = ideal - stop
        const reward = profit - ideal
        rrRatio = risk > 0 ? (reward / risk).toFixed(2) : null
    }

    return { ideal, second, stop, profit, rrRatio }
})

// ── 箱体位置 ──
const boxMeta = computed(() => props.t0Signal?.strategyMeta?.boxOscillation || null)

const boxPosition = computed(() => {
    const b = boxMeta.value
    if (!b || b.support == null || b.resistance == null) return null
    const range = b.resistance - b.support
    if (range <= 0) return null
    const last = lastPrice.value
    if (last == null) return null
    return Math.max(0, Math.min(1, (last - b.support) / range))
})

// ── 情绪周期（for conditional divider） ──
const sentimentMeta = computed(() => props.t0Signal?.strategyMeta?.sentimentCycle || null)

// ── 结构分析（for conditional divider） ──
const chanMeta = computed(() => props.t0Signal?.strategyMeta?.chanTheory || null)
const waveMeta = computed(() => props.t0Signal?.strategyMeta?.elliottWave || null)

// ── 龙头特征（for conditional divider） ──
const dragonMeta = computed(() => props.t0Signal?.strategyMeta?.dragonHead || null)

// ── 共享 computed（避免子组件重复计算） ──
const buyScore = computed(() => {
    const v = props.t0Signal?.scores?.buy
    const n = typeof v === 'number' && Number.isFinite(v) ? v * 100 : 50
    return Math.max(0, Math.min(100, Math.round(n)))
})

const sellScore = computed(() => {
    const v = props.t0Signal?.scores?.sell
    const n = typeof v === 'number' && Number.isFinite(v) ? v * 100 : 50
    return Math.max(0, Math.min(100, Math.round(n)))
})

const volTrendInfo = computed(() => {
    const m = props.t0Signal?.strategyMeta?.sentimentCycle
    if (!m || !m.volTrending) return null
    const map = {
        RISING: { label: '放量', cls: 'vol--rising' },
        FALLING: { label: '缩量', cls: 'vol--falling' },
        FLAT: { label: '平稳', cls: 'vol--flat' },
    }
    return map[m.volTrending] || { label: m.volTrending, cls: 'vol--flat' }
})
</script>

<template>
    <section class="rp">
        <RpSignalHeader
            :currentStock="currentStock"
            :marketStatus="marketStatus"
            :t0Signal="t0Signal"
            :aiReport="aiReport"
            :isAnalyzing="isAnalyzing"
            :supportPrice="supportPrice"
            :pressurePrice="pressurePrice"
            :buyScore="buyScore"
            :sellScore="sellScore"
            @refresh="emit('refresh')"
        />

        <div class="rp__card m-panel">
            <!-- 趋势预测 -->
            <RpTrendForecast
                :t0Signal="t0Signal"
                :aiReport="aiReport"
                :klineData="klineData"
                :buyScore="buyScore"
                :sellScore="sellScore"
                :volTrendInfo="volTrendInfo"
            />

            <div class="m-divider" style="margin: 10px 0"></div>

            <!-- 情绪周期 (可折叠) -->
            <RpSentimentCycle :t0Signal="t0Signal" :volTrendInfo="volTrendInfo" />

            <div class="m-divider" style="margin: 10px 0" v-if="sentimentMeta"></div>

            <!-- 信号组成 -->
            <RpSignalComposition :t0Signal="t0Signal" />

            <div class="m-divider" style="margin: 10px 0"></div>

            <!-- 结构分析 (可折叠) -->
            <RpStructureAnalysis :t0Signal="t0Signal" />

            <div class="m-divider" style="margin: 10px 0" v-if="chanMeta || waveMeta"></div>

            <!-- 龙头特征 (可折叠) -->
            <RpDragonHead :t0Signal="t0Signal" />

            <div class="m-divider" style="margin: 10px 0" v-if="dragonMeta"></div>

            <!-- 狙击点位 -->
            <div class="rp__block">
                <div class="rp__blockTitle">狙击点位</div>
                <div class="rp__sniperGrid">
                    <div class="rp__sniperItem">
                        <span class="rp__sniperLabel">理想买入</span>
                        <span class="rp__sniperPrice rp__sniperPrice--buy">
                            {{ fmt(sniperLevels.ideal) }}
                        </span>
                    </div>
                    <div class="rp__sniperItem">
                        <span class="rp__sniperLabel">二次买入</span>
                        <span class="rp__sniperPrice rp__sniperPrice--second">
                            {{ fmt(sniperLevels.second) }}
                        </span>
                    </div>
                    <div class="rp__sniperItem">
                        <span class="rp__sniperLabel">止损价位</span>
                        <span class="rp__sniperPrice rp__sniperPrice--stop">
                            {{ fmt(sniperLevels.stop) }}
                        </span>
                    </div>
                    <div class="rp__sniperItem">
                        <span class="rp__sniperLabel">止盈目标</span>
                        <span class="rp__sniperPrice rp__sniperPrice--profit">
                            {{ fmt(sniperLevels.profit) }}
                        </span>
                    </div>
                </div>
                <div class="rp__sniperRR" v-if="sniperLevels.rrRatio">
                    盈亏比 <strong>1 : {{ sniperLevels.rrRatio }}</strong>
                </div>
            </div>

            <div class="m-divider" style="margin: 10px 0"></div>

            <!-- 箱体位置 -->
            <div class="rp__block" v-if="boxMeta">
                <div class="rp__blockTitle">箱体区间</div>
                <div class="rp__levelsCompact">
                    <span class="rp__lv"><span class="rp__k">箱体支撑</span> <span class="rp__priceV--support">{{ fmt(boxMeta.support) }}</span></span>
                    <span class="rp__lv"><span class="rp__k">箱体阻力</span> <span class="rp__priceV--pressure">{{ fmt(boxMeta.resistance) }}</span></span>
                    <span class="rp__lv rp__lv--muted"><span class="rp__k">箱宽</span> {{ boxMeta.width }}%</span>
                </div>
                <div v-if="boxPosition != null" class="rp__boxPosWrap" style="margin-top:6px">
                    <span class="rp__k">箱体位置</span>
                    <div class="rp__boxPosTrack">
                        <div class="rp__boxPosDot" :style="{ left: (boxPosition * 100) + '%' }"></div>
                    </div>
                </div>
            </div>

            <div class="rp__hint m-subtle">
                盘口数据来源于实时行情接口，可能存在延迟。
            </div>
        </div>
    </section>
</template>

<style scoped>
.rp {
    display: flex;
    flex-direction: column;
    gap: var(--gap-2);
    min-width: 320px;
}

.rp__card {
    padding: 12px;
}

.rp__blockTitle {
    font-size: 11px;
    color: var(--text-3);
    margin-bottom: 8px;
    text-transform: uppercase;
    letter-spacing: 1px;
}

.rp__empty {
    color: var(--text-3);
    font-size: 12px;
}

/* 关键位紧凑横排 */
.rp__levelsCompact {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    align-items: center;
}

.rp__lv {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text-1);
}

.rp__lv--muted {
    opacity: 0.7;
}

.rp__lv--focus {
    color: rgba(67, 214, 255, 0.9);
    font-weight: 600;
}

.rp__k {
    font-size: 10px;
    color: var(--text-3);
    margin-right: 3px;
}

.rp__hint {
    margin-top: 10px;
    font-size: 11px;
    display: flex;
    align-items: center;
    gap: 6px;
}

.rp__priceV--support { color: var(--success); }
.rp__priceV--pressure { color: var(--danger); }

/* 狙击点位 */
.rp__sniperGrid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
}

.rp__sniperItem {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 6px 10px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.06);
}

.rp__sniperLabel {
    font-size: 11px;
    color: var(--text-3);
}

.rp__sniperPrice {
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 700;
}

.rp__sniperPrice--buy { color: var(--success); text-shadow: 0 0 8px rgba(62,226,143,0.2); }
.rp__sniperPrice--second { color: rgba(67,214,255,0.9); text-shadow: 0 0 8px rgba(67,214,255,0.2); }
.rp__sniperPrice--stop { color: var(--danger); text-shadow: 0 0 8px rgba(255,84,104,0.2); }
.rp__sniperPrice--profit { color: var(--warning, #f0b429); text-shadow: 0 0 8px rgba(240,180,41,0.2); }

.rp__sniperRR {
    margin-top: 6px;
    font-size: 11px;
    color: var(--text-3);
    text-align: right;
}
.rp__sniperRR strong {
    color: var(--text-1);
    font-weight: 600;
}

/* 箱体位置条 */
.rp__boxPosWrap {
    display: flex;
    align-items: center;
    gap: 8px;
}
.rp__boxPosTrack {
    flex: 1;
    height: 8px;
    border-radius: 999px;
    background: linear-gradient(90deg, rgba(62, 226, 143, 0.25), rgba(240, 180, 41, 0.25), rgba(255, 84, 104, 0.25));
    position: relative;
}
.rp__boxPosDot {
    position: absolute;
    top: 50%;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: rgba(67, 214, 255, 0.9);
    border: 2px solid rgba(67, 214, 255, 0.4);
    box-shadow: 0 0 8px rgba(67, 214, 255, 0.3);
    transform: translate(-50%, -50%);
}

/* 活跃策略标签 (kept for possible reuse) */
.rp__strategyTags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 8px;
}
.rp__strategyTag {
    font-size: 10px;
    padding: 2px 8px;
    border-radius: 4px;
    background: rgba(180, 107, 255, 0.1);
    color: rgba(180, 107, 255, 0.9);
    border: 1px solid rgba(180, 107, 255, 0.2);
    letter-spacing: 0.3px;
}

@media (max-width: 920px) {
    .rp__sniperGrid { grid-template-columns: 1fr; }
}
</style>
