<script setup>
import { ref, computed } from 'vue'
import { fmt } from '@/utils/format'

const props = defineProps({
    t0Signal: { type: Object, default: null },
    volTrendInfo: { type: Object, default: null },
})

const expanded = ref(false)

const sentimentMeta = computed(() => props.t0Signal?.strategyMeta?.sentimentCycle || null)

const sentimentPhaseInfo = computed(() => {
    const m = sentimentMeta.value
    if (!m || !m.phase) return null
    const map = {
        BOTTOM: { label: '底部区域', cls: 'phase--bottom' },
        TOP: { label: '顶部区域', cls: 'phase--top' },
        NEUTRAL: { label: '中性区域', cls: 'phase--neutral' },
    }
    return map[m.phase] || { label: m.phase, cls: 'phase--neutral' }
})
</script>

<template>
    <div class="rp__block" v-if="sentimentMeta">
        <div class="rp__sectionHeader" @click="expanded = !expanded">
            <span class="rp__blockTitle" style="margin-bottom:0">情绪周期</span>
            <span class="rp__expandIcon" :class="{ 'is-open': expanded }">▸</span>
        </div>
        <div class="rp__sectionBody">
            <div class="rp__sentimentRow">
                <span v-if="sentimentPhaseInfo" class="rp__phaseBadge" :class="sentimentPhaseInfo.cls">{{ sentimentPhaseInfo.label }}</span>
                <span class="rp__sentimentDots" v-if="sentimentMeta.bottomScore != null">
                    底部特征 {{ sentimentMeta.bottomScore }}/5
                </span>
                <span class="rp__sentimentDots" v-if="sentimentMeta.topScore != null">
                    顶部特征 {{ sentimentMeta.topScore }}/5
                </span>
            </div>
            <div class="rp__sentimentDetail" v-if="expanded && sentimentMeta">
                <span v-if="sentimentMeta.avgVol5" class="rp__lv"><span class="rp__k">Vol5</span>{{ fmt(sentimentMeta.avgVol5) }}</span>
                <span v-if="sentimentMeta.avgVol20" class="rp__lv"><span class="rp__k">Vol20</span>{{ fmt(sentimentMeta.avgVol20) }}</span>
                <span v-if="sentimentMeta.avgVol60" class="rp__lv"><span class="rp__k">Vol60</span>{{ fmt(sentimentMeta.avgVol60) }}</span>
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

/* 情绪周期 */
.rp__sentimentRow {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 6px;
}
.rp__phaseBadge {
    font-size: 11px;
    font-weight: 600;
    padding: 3px 10px;
    border-radius: 6px;
    letter-spacing: 0.5px;
}
.phase--bottom {
    background: rgba(62, 226, 143, 0.15);
    color: rgba(62, 226, 143, 1);
    border: 1px solid rgba(62, 226, 143, 0.3);
}
.phase--top {
    background: rgba(255, 84, 104, 0.15);
    color: rgba(255, 84, 104, 1);
    border: 1px solid rgba(255, 84, 104, 0.3);
}
.phase--neutral {
    background: rgba(255, 255, 255, 0.06);
    color: var(--text-3);
    border: 1px solid rgba(255, 255, 255, 0.08);
}
.rp__sentimentDots {
    font-size: 11px;
    color: var(--text-2);
    font-family: var(--font-mono);
}
.rp__sentimentDetail {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    margin-top: 6px;
}

.rp__lv {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text-1);
}

.rp__k {
    font-size: 10px;
    color: var(--text-3);
    margin-right: 3px;
}

/* 量能趋势 (used in vol badge within this component) */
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
</style>
