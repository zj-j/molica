<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
    currentStock: { type: Object, default: null },
    marketStatus: { type: String, default: '' },
    t0Signal: { type: Object, default: null },
    aiReport: { type: Object, default: null },
    klineData: { type: Array, default: () => [] },
})

const timeline = ref([])
const lastProximityEventAt = ref({ support: 0, resistance: 0 })
const lastProximityLevel = ref({ support: null, resistance: null })

const proxConfig = ref({
    warnPct: 0.3,
    hintPct: 0.8,
    cooldownSec: 60,
})

try {
    const raw = localStorage.getItem('MOLICA_RP_PROX')
    if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') {
            const warnPct = Number(parsed.warnPct)
            const hintPct = Number(parsed.hintPct)
            const cooldownSec = Number(parsed.cooldownSec)
            if (Number.isFinite(warnPct) && warnPct > 0 && warnPct < 5) proxConfig.value.warnPct = warnPct
            if (Number.isFinite(hintPct) && hintPct > 0 && hintPct < 10) proxConfig.value.hintPct = hintPct
            if (Number.isFinite(cooldownSec) && cooldownSec >= 10 && cooldownSec <= 600) proxConfig.value.cooldownSec = cooldownSec
        }
    }
} catch {
    // ignore
}

watch(
    proxConfig,
    (v) => {
        try {
            localStorage.setItem('MOLICA_RP_PROX', JSON.stringify(v))
        } catch {
            // ignore
        }
    },
    { deep: true }
)

function pushTimeline(type, title, detail) {
    // 避免频繁插入导致布局抖动（进而触发 ResizeObserver loop）
    if (typeof window !== 'undefined' && window.requestAnimationFrame) {
        window.requestAnimationFrame(() => {
            timeline.value.unshift({
                id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
                ts: new Date(),
                type,
                title,
                detail,
            })
            if (timeline.value.length > 24) timeline.value.length = 24
        })
        return
    }
    timeline.value.unshift({
        id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
        ts: new Date(),
        type,
        title,
        detail,
    })
    if (timeline.value.length > 24) timeline.value.length = 24
}

watch(
    () => props.t0Signal,
    (next, prev) => {
        if (!next) return
        const changed = JSON.stringify(next) !== JSON.stringify(prev)
        if (!changed) return
        const title = `T0 信号：${next.action || 'UNKNOWN'}`
        const detail = next.message || ''
        pushTimeline('signal', title, detail)
    },
    { deep: true }
)

watch(
    () => props.aiReport,
    (next, prev) => {
        if (!next) return
        const changed = JSON.stringify(next) !== JSON.stringify(prev)
        if (!changed) return
        const title = `AI 报告：${next.suggestion || 'READY'}`
        const detail = next.summary || ''
        pushTimeline('report', title, detail)
    },
    { deep: true }
)

// proximitySignals 的 watch 必须放在 proximitySignals 定义之后，
// 否则会触发 TDZ: Cannot access 'proximitySignals' before initialization

const signalLabel = computed(() => {
    if (props.t0Signal?.action && props.t0Signal.action !== 'HOLD') return props.t0Signal.action
    if (props.aiReport?.suggestion) return props.aiReport.suggestion
    return 'WAIT'
})

const signalTone = computed(() => {
    const s = signalLabel.value
    if (/BUY|买|增/.test(s)) return 'long'
    if (/SELL|卖|减/.test(s)) return 'short'
    if (s === 'WAIT' || s === 'HOLD') return 'neutral'
    return 'neutral'
})

const confidencePct = computed(() => {
    const c = props.t0Signal?.confidence
    if (typeof c === 'number' && Number.isFinite(c)) return Math.max(0, Math.min(1, c)) * 100
    const raw = props.aiReport?.confidence
    const n = typeof raw === 'string' ? parseFloat(raw) : Number(raw)
    if (!Number.isFinite(n)) return 0
    return Math.max(0, Math.min(100, n))
})

const explanation = computed(() => {
    if (props.t0Signal?.message) return props.t0Signal.message
    if (props.aiReport?.summary) return props.aiReport.summary
    return '暂无信号解释。建议先运行一次风险扫描。'
})

const riskLevel = computed(() => props.aiReport?.riskLevel || '未知')

const negativeAlerts = computed(() => {
    const arr = props.aiReport?.negativeAlerts
    return Array.isArray(arr) ? arr.slice(0, 6) : []
})

const factors = computed(() => {
    const obj = props.aiReport?.riskFactors
    if (!obj || typeof obj !== 'object') return []
    return Object.entries(obj)
        .map(([k, v]) => ({ key: k, val: Number(v) }))
        .filter((x) => Number.isFinite(x.val))
        .sort((a, b) => b.val - a.val)
        .slice(0, 6)
})

function factorLabel(key) {
    const map = {
        fundamentals: '基本面',
        technical: '技术面',
        sentiment: '舆情',
        liquidity: '流动性',
        valuation: '估值',
        policy: '政策',
    }
    return map[key] || key
}

function asNumber(n) {
    const x = typeof n === 'string' ? parseFloat(n) : Number(n)
    return Number.isFinite(x) ? x : null
}

function toOHLC(row) {
    if (!row || typeof row !== 'object') return null
    const high = asNumber(row.high ?? row.h)
    const low = asNumber(row.low ?? row.l)
    const close = asNumber(row.close ?? row.c)
    if (high == null || low == null || close == null) return null
    return { high, low, close }
}

const keyLevels = computed(() => {
    const rows = Array.isArray(props.klineData) ? props.klineData : []
    const windowSize = Math.min(60, rows.length)
    const slice = rows.slice(-windowSize)
    const ohlc = slice.map(toOHLC).filter(Boolean)
    if (!ohlc.length) return { hi: null, lo: null, mid: null, range: null }

    let hi = -Infinity
    let lo = Infinity
    for (const r of ohlc) {
        if (r.high > hi) hi = r.high
        if (r.low < lo) lo = r.low
    }
    const last = ohlc[ohlc.length - 1].close
    const mid = (hi + lo) / 2
    const range = hi - lo
    return {
        hi,
        lo,
        mid,
        range,
        last,
        window: windowSize,
    }
})

const proximitySignals = computed(() => {
    const lv = keyLevels.value
    if (!lv || lv.hi == null || lv.lo == null || lv.last == null) return []
    if (lv.hi <= 0 || lv.lo <= 0) return []

    const distHigh = (lv.hi - lv.last) / lv.hi
    const distLow = (lv.last - lv.lo) / lv.lo

    const warn = proxConfig.value.warnPct / 100
    const hint = proxConfig.value.hintPct / 100

    function classify(dist) {
        if (!Number.isFinite(dist)) return null
        if (dist < 0) return null
        if (dist <= warn) return { level: 'warn', label: `${(dist * 100).toFixed(2)}%` }
        if (dist <= hint) return { level: 'hint', label: `${(dist * 100).toFixed(2)}%` }
        return null
    }

    const hitHigh = classify(distHigh)
    const hitLow = classify(distLow)

    const out = []
    if (hitHigh) {
        out.push({
            side: 'resistance',
            level: hitHigh.level,
            title: '接近阻力位 High',
            detail: `距离：${hitHigh.label}（${fmt(lv.hi)}）`,
            advice:
                hitHigh.level === 'warn'
                    ? '倾向：减仓/止盈；避免追涨，等待有效突破确认。'
                    : '倾向：收紧止盈；观察是否放量突破或冲高回落。',
        })
    }
    if (hitLow) {
        out.push({
            side: 'support',
            level: hitLow.level,
            title: '接近支撑位 Low',
            detail: `距离：${hitLow.label}（${fmt(lv.lo)}）`,
            advice:
                hitLow.level === 'warn'
                    ? '倾向：观察承接/止跌信号；谨慎分批，严格止损。'
                    : '倾向：留意企稳与回抽；等待确认后再加仓。',
        })
    }

    return out
})

watch(
    () => proximitySignals.value,
    (next) => {
        const now = Date.now()
        const cooldownMs = Math.max(10, proxConfig.value.cooldownSec) * 1000
        const bySide = new Map(next.map((x) => [x.side, x]))
        for (const side of ['support', 'resistance']) {
            const hit = bySide.get(side)
            if (!hit) {
                lastProximityLevel.value[side] = null
                continue
            }

            const prevLevel = lastProximityLevel.value[side]
            const prevAt = lastProximityEventAt.value[side] || 0
            const shouldEmit = hit.level !== prevLevel || now - prevAt > cooldownMs
            if (!shouldEmit) continue

            const type = hit.level === 'warn' ? 'alert' : 'hint'
            pushTimeline(type, hit.title, `${hit.detail}${hit.advice ? `\n${hit.advice}` : ''}`)
            lastProximityLevel.value[side] = hit.level
            lastProximityEventAt.value[side] = now
        }
    },
    { deep: true }
)

const reasoningBlocks = computed(() => {
    const r = props.aiReport
    if (!r || typeof r !== 'object') return []
    const blocks = []
    if (r.fundamentalAnalysis) blocks.push({ title: '基本面', content: r.fundamentalAnalysis })
    if (r.technicalAnalysis) blocks.push({ title: '技术面', content: r.technicalAnalysis })
    if (r.riskSummary) blocks.push({ title: '风险摘要', content: r.riskSummary })
    if (r.keyRisks) blocks.push({ title: '关键风险', content: r.keyRisks })
    if (r.keySupport) blocks.push({ title: '关键支撑/阻力', content: r.keySupport })
    return blocks.slice(0, 4)
})

function fmt(n) {
    if (n == null || !Number.isFinite(n)) return '--'
    const abs = Math.abs(n)
    if (abs >= 1000) return n.toFixed(0)
    if (abs >= 100) return n.toFixed(1)
    return n.toFixed(2)
}

function fmtTime(d) {
    try {
        return new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    } catch {
        return ''
    }
}
</script>

<template>
    <section class="rp">
        <header class="rp__header m-panel m-panel--strong">
            <div class="rp__title">
                <div class="m-title">研究终端</div>
                <div class="m-subtle">Signal & Reasoning</div>
            </div>
            <div class="rp__meta">
                <div class="rp__chip">{{ marketStatus || 'OFFLINE' }}</div>
                <div class="rp__chip" v-if="currentStock">{{ currentStock.code }}</div>
            </div>
        </header>

        <div class="rp__card m-panel">
            <div class="rp__cardHead">
                <div class="rp__sig">
                    <div class="rp__sigLabel" :data-tone="signalTone">{{ signalLabel }}</div>
                    <div class="rp__sigExplain">{{ explanation }}</div>
                </div>
                <div class="rp__confidence">
                    <div class="rp__confLabel">Confidence</div>
                    <div class="rp__bar">
                        <div class="rp__barFill" :style="{ width: confidencePct + '%' }"></div>
                    </div>
                    <div class="rp__confVal">{{ Math.round(confidencePct) }}%</div>
                </div>
            </div>

            <div class="m-divider" style="margin: 12px 0"></div>

            <div class="rp__grid">
                <div class="rp__block">
                    <div class="rp__blockTitle">风险等级</div>
                    <div class="rp__risk" :data-risk="riskLevel">{{ riskLevel }}</div>
                    <div class="rp__alerts" v-if="negativeAlerts.length">
                        <div class="rp__alert" v-for="a in negativeAlerts" :key="a">{{ a }}</div>
                    </div>
                    <div class="rp__empty" v-else>暂无重大预警</div>
                </div>

                <div class="rp__block">
                    <div class="rp__blockTitle">风险因子（Top）</div>
                    <div v-if="factors.length" class="rp__factors">
                        <div v-for="f in factors" :key="f.key" class="rp__factor">
                            <div class="rp__factorName">{{ factorLabel(f.key) }}</div>
                            <div class="rp__factorBar">
                                <div class="rp__factorFill" :style="{ width: (f.val * 10) + '%' }"></div>
                            </div>
                            <div class="rp__factorVal">{{ f.val }}/10</div>
                        </div>
                    </div>
                    <div class="rp__empty" v-else>未生成风险因子</div>
                </div>
            </div>

            <div class="m-divider" style="margin: 12px 0"></div>

            <div class="rp__grid" style="grid-template-columns: 1fr;">
                <div class="rp__block">
                    <div class="rp__blockTitle">关键位（近 {{ keyLevels.window || 0 }} 根）</div>
                    <div v-if="proximitySignals.length" class="rp__prox">
                        <div v-for="p in proximitySignals" :key="p.side" class="rp__proxItem" :data-level="p.level">
                            <div class="rp__proxTitle">{{ p.title }}</div>
                            <div class="rp__proxDetail">{{ p.detail }}</div>
                            <div v-if="p.advice" class="rp__proxAdvice">{{ p.advice }}</div>
                        </div>
                    </div>
                    <div v-if="keyLevels.hi != null" class="rp__levels">
                        <div class="rp__level"><span class="rp__k">High</span><span class="rp__v">{{ fmt(keyLevels.hi) }}</span></div>
                        <div class="rp__level"><span class="rp__k">Mid</span><span class="rp__v">{{ fmt(keyLevels.mid) }}</span></div>
                        <div class="rp__level"><span class="rp__k">Low</span><span class="rp__v">{{ fmt(keyLevels.lo) }}</span></div>
                        <div class="rp__level rp__level--muted"><span class="rp__k">Range</span><span class="rp__v">{{ fmt(keyLevels.range) }}</span></div>
                        <div class="rp__level rp__level--focus"><span class="rp__k">Last</span><span class="rp__v">{{ fmt(keyLevels.last) }}</span></div>
                    </div>
                    <div class="rp__empty" v-else>暂无 K 线数据</div>
                </div>

                <div class="rp__block" v-if="reasoningBlocks.length">
                    <div class="rp__blockTitle">结构化解释</div>
                    <div class="rp__blocks">
                        <div v-for="b in reasoningBlocks" :key="b.title" class="rp__blk">
                            <div class="rp__blkTitle">{{ b.title }}</div>
                            <div class="rp__blkBody">{{ b.content }}</div>
                        </div>
                    </div>
                </div>

                <div class="rp__block">
                    <div class="rp__blockTitle">事件时间线</div>
                    <div v-if="timeline.length" class="rp__timeline">
                        <div v-for="e in timeline" :key="e.id" class="rp__event" :data-type="e.type">
                            <div class="rp__eventMeta">
                                <span class="rp__eventDot"></span>
                                <span class="rp__eventTime">{{ fmtTime(e.ts) }}</span>
                                <span class="rp__eventTitle">{{ e.title }}</span>
                            </div>
                            <div v-if="e.detail" class="rp__eventDetail">{{ e.detail }}</div>
                        </div>
                    </div>
                    <div class="rp__empty" v-else>等待信号/报告更新…</div>
                </div>
            </div>

            <div class="rp__hint m-subtle">
                提示：深度盘口为 mock，已切换为“研究/解释”面板。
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

.rp__header {
    padding: 12px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.rp__meta {
    display: flex;
    gap: 8px;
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

.rp__cardHead {
    display: grid;
    grid-template-columns: 1fr 150px;
    gap: 12px;
    align-items: start;
}

.rp__sigLabel {
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 1px;
    color: var(--text-1);
}

.rp__sigLabel[data-tone="long"] {
    color: var(--success);
    text-shadow: 0 0 16px rgba(62, 226, 143, 0.18);
}

.rp__sigLabel[data-tone="short"] {
    color: var(--danger);
    text-shadow: 0 0 16px rgba(255, 84, 104, 0.18);
}

.rp__sigExplain {
    margin-top: 6px;
    color: var(--text-2);
    line-height: 1.35;
    font-size: 12px;
}

.rp__confLabel {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-3);
    margin-bottom: 6px;
}

.rp__bar {
    height: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
}

.rp__barFill {
    height: 100%;
    background: linear-gradient(
        90deg,
        rgba(67, 214, 255, 0.65),
        rgba(180, 107, 255, 0.75)
    );
    box-shadow: 0 0 12px rgba(67, 214, 255, 0.18);
}

.rp__confVal {
    margin-top: 8px;
    text-align: right;
    font-family: var(--font-mono);
    color: var(--text-2);
    font-size: 11px;
}

.rp__grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
}

.rp__blockTitle {
    font-size: 11px;
    color: var(--text-3);
    margin-bottom: 8px;
    text-transform: uppercase;
    letter-spacing: 1px;
}

.rp__risk {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 6px 10px;
    border-radius: 10px;
    border: 1px solid var(--border);
    font-family: var(--font-mono);
    color: var(--text-1);
    background: rgba(10, 16, 22, 0.35);
}

.rp__alerts {
    margin-top: 10px;
    display: grid;
    gap: 6px;
}

.rp__alert {
    font-size: 12px;
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid rgba(255, 84, 104, 0.25);
    background: rgba(255, 84, 104, 0.06);
    color: var(--text-1);
}

.rp__factors {
    display: grid;
    gap: 8px;
}

.rp__factor {
    display: grid;
    grid-template-columns: 64px 1fr 52px;
    gap: 8px;
    align-items: center;
}

.rp__factorName {
    font-size: 12px;
    color: var(--text-2);
}

.rp__factorBar {
    height: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
}

.rp__factorFill {
    height: 100%;
    background: rgba(67, 214, 255, 0.55);
}

.rp__factorVal {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-3);
    text-align: right;
}

.rp__empty {
    color: var(--text-3);
    font-size: 12px;
}

.rp__levels {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
}

.rp__prox {
    display: grid;
    gap: 8px;
    margin-bottom: 10px;
}

.rp__proxItem {
    padding: 10px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: rgba(10, 16, 22, 0.22);
}

.rp__proxItem[data-level="hint"] {
    border-color: rgba(67, 214, 255, 0.28);
}

.rp__proxItem[data-level="warn"] {
    border-color: rgba(255, 84, 104, 0.28);
    background: rgba(255, 84, 104, 0.06);
}

.rp__proxTitle {
    font-size: 12px;
    font-weight: 700;
    color: var(--text-1);
}

.rp__proxDetail {
    margin-top: 4px;
    font-size: 12px;
    color: var(--text-2);
    font-family: var(--font-mono);
}

.rp__proxAdvice {
    margin-top: 6px;
    font-size: 12px;
    color: var(--text-2);
    line-height: 1.4;
}

.rp__level {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: rgba(10, 16, 22, 0.25);
}

.rp__level--muted {
    opacity: 0.9;
}

.rp__level--focus {
    border-color: rgba(67, 214, 255, 0.35);
    box-shadow: 0 0 18px rgba(67, 214, 255, 0.08);
}

.rp__k {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-3);
}

.rp__v {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text-1);
}

.rp__blocks {
    display: grid;
    gap: 10px;
}

.rp__blk {
    padding: 10px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: rgba(10, 16, 22, 0.22);
}

.rp__blkTitle {
    font-size: 12px;
    font-weight: 700;
    color: var(--text-1);
    margin-bottom: 6px;
}

.rp__blkBody {
    font-size: 12px;
    line-height: 1.45;
    color: var(--text-2);
    white-space: pre-wrap;
}

.rp__timeline {
    display: grid;
    gap: 8px;
}

.rp__event {
    padding: 10px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: rgba(10, 16, 22, 0.22);
}

.rp__event[data-type="signal"] {
    border-color: rgba(62, 226, 143, 0.22);
}

.rp__event[data-type="report"] {
    border-color: rgba(180, 107, 255, 0.22);
}

.rp__event[data-type="hint"] {
    border-color: rgba(67, 214, 255, 0.22);
}

.rp__event[data-type="alert"] {
    border-color: rgba(255, 84, 104, 0.28);
    background: rgba(255, 84, 104, 0.06);
}

.rp__eventMeta {
    display: flex;
    align-items: center;
    gap: 8px;
}

.rp__eventDot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.25);
}

.rp__event[data-type="signal"] .rp__eventDot {
    background: rgba(62, 226, 143, 0.6);
}

.rp__event[data-type="report"] .rp__eventDot {
    background: rgba(180, 107, 255, 0.65);
}

.rp__event[data-type="hint"] .rp__eventDot {
    background: rgba(67, 214, 255, 0.6);
}

.rp__event[data-type="alert"] .rp__eventDot {
    background: rgba(255, 84, 104, 0.72);
}

.rp__eventTime {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-3);
}

.rp__eventTitle {
    font-size: 12px;
    color: var(--text-1);
    font-weight: 600;
}

.rp__eventDetail {
    margin-top: 6px;
    font-size: 12px;
    color: var(--text-2);
    line-height: 1.4;
    white-space: pre-wrap;
}

@media (max-width: 920px) {
    .rp__cardHead {
        grid-template-columns: 1fr;
    }
    .rp__levels {
        grid-template-columns: 1fr;
    }
}

.rp__hint {
    margin-top: 12px;
    font-size: 11px;
}
</style>
