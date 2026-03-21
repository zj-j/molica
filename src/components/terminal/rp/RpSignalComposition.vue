<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
    t0Signal: { type: Object, default: null },
})

const expanded = ref(false)

const ALL_STRATEGY_NAMES = [
    '趋势分级', '量价形态', 'K线形态', '箱体震荡',
    '缠论', '波浪理论', '情绪周期', '龙头策略',
]

const signalComposition = computed(() => {
    const rawSignals = props.t0Signal?.signals || []
    const active = props.t0Signal?.activeStrategies || []

    const strategySignalMap = {
        '趋势分级': ['BIAS_', 'TREND_'],
        '量价形态': ['SHRINK_', 'VOLUME_BREAKOUT', 'BOTTOM_VOLUME'],
        'K线形态': ['ONE_YANG'],
        '箱体震荡': ['BOX_'],
        '缠论': ['CHAN_'],
        '波浪理论': ['WAVE'],
        '情绪周期': ['SENTIMENT_BOTTOM', 'SENTIMENT_TOP'],
        '龙头策略': ['DRAGON_'],
    }

    return ALL_STRATEGY_NAMES.map(name => {
        const prefixes = strategySignalMap[name] || []
        const matched = rawSignals.filter(s => prefixes.some(p => s.name.startsWith(p)))
        let status = 'inactive'
        let detail = ''
        if (matched.length > 0) {
            const first = matched[0]
            status = first.direction === 'BUY' ? 'buy' : 'sell'
            detail = matched.map(m => m.detail).join('; ')
        } else if (active.includes(name)) {
            status = 'inactive'
            detail = '已计算，无信号'
        }
        return { name, status, detail }
    })
})

const signalDetails = computed(() => signalComposition.value.filter(x => x.detail))
</script>

<template>
    <div class="rp__block">
        <div class="rp__sectionHeader" @click="expanded = !expanded">
            <span class="rp__blockTitle" style="margin-bottom:0">信号组成</span>
            <span class="rp__expandIcon" :class="{ 'is-open': expanded }">▸</span>
        </div>
        <div class="rp__compGrid">
            <div class="rp__compItem" v-for="s in signalComposition" :key="s.name">
                <span class="rp__compDot" :class="'rp__compDot--' + s.status"></span>
                <span class="rp__compName">{{ s.name }}</span>
            </div>
        </div>
        <div class="rp__compDetails" v-if="expanded">
            <div v-for="s in signalDetails" :key="s.name + '-d'" class="rp__compDetailRow">
                <span class="rp__compDot" :class="'rp__compDot--' + s.status"></span>
                <span class="rp__compDetailName">{{ s.name }}</span>
                <span class="rp__compDetailText">{{ s.detail }}</span>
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

/* 折叠组件 */
.rp__sectionHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    cursor: pointer;
    padding: 2px 0;
    user-select: none;
}
.rp__sectionHeader:hover .rp__blockTitle {
    color: var(--text-2);
}
.rp__expandIcon {
    font-size: 12px;
    color: var(--text-3);
    transition: transform 0.2s ease;
    display: inline-block;
}
.rp__expandIcon.is-open {
    transform: rotate(90deg);
}

/* 信号组成网格 */
.rp__compGrid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 12px;
    margin-top: 6px;
}
.rp__compItem {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 0;
}
.rp__compDot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
}
.rp__compDot--buy {
    background: var(--success);
    box-shadow: 0 0 6px rgba(62, 226, 143, 0.4);
}
.rp__compDot--sell {
    background: var(--danger);
    box-shadow: 0 0 6px rgba(255, 84, 104, 0.4);
}
.rp__compDot--inactive {
    background: rgba(255, 255, 255, 0.15);
}
.rp__compName {
    font-size: 11px;
    color: var(--text-2);
}
.rp__compDetails {
    margin-top: 8px;
    display: grid;
    gap: 4px;
}
.rp__compDetailRow {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 10px;
}
.rp__compDetailName {
    color: var(--text-2);
    min-width: 48px;
    flex-shrink: 0;
}
.rp__compDetailText {
    color: var(--text-3);
}
</style>
