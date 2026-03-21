<script setup>
import { ref, computed } from 'vue'
import { fmt } from '@/utils/format'

const props = defineProps({
    t0Signal: { type: Object, default: null },
})

const expanded = ref(false)

const chanMeta = computed(() => props.t0Signal?.strategyMeta?.chanTheory || null)
const waveMeta = computed(() => props.t0Signal?.strategyMeta?.elliottWave || null)
const boxMeta = computed(() => props.t0Signal?.strategyMeta?.boxOscillation || null)

const fibTargets = computed(() => {
    const w = props.t0Signal?.strategyMeta?.elliottWave
    if (!w || !w.fibonacci) return null
    const f = w.fibonacci
    return {
        w2_38: f.wave2Retrace38 ?? null,
        w2_62: f.wave2Retrace62 ?? null,
        w3_162: f.wave3Target162 ?? null,
        w3_262: f.wave3Target262 ?? null,
    }
})

const hasData = computed(() => !!(chanMeta.value || waveMeta.value))
</script>

<template>
    <div class="rp__block" v-if="hasData">
        <div class="rp__sectionHeader" @click="expanded = !expanded">
            <span class="rp__blockTitle" style="margin-bottom:0">结构分析</span>
            <span class="rp__expandIcon" :class="{ 'is-open': expanded }">▸</span>
        </div>
        <div class="rp__structureInfo">
            <span v-if="chanMeta && chanMeta.lastHub" class="rp__structItem">
                缠论中枢 {{ chanMeta.lastHub.low.toFixed(2) }}-{{ chanMeta.lastHub.high.toFixed(2) }}
                <template v-if="chanMeta.divergence?.topDivergence"> · 顶背驰</template>
                <template v-if="chanMeta.divergence?.bottomDivergence"> · 底背驰</template>
            </span>
            <span v-if="waveMeta && waveMeta.waveType" class="rp__structItem">
                {{ waveMeta.waveType === 'IMPULSE_UP' ? '上升推动浪' : '下降推动浪' }} (W{{ waveMeta.currentWave }})
            </span>
        </div>
        <div class="rp__fibGrid" v-if="expanded && fibTargets">
            <div class="rp__fibItem">
                <span class="rp__fibLabel">W2回撤38%</span>
                <span class="rp__fibPrice">{{ fmt(fibTargets.w2_38) }}</span>
            </div>
            <div class="rp__fibItem">
                <span class="rp__fibLabel">W2回撤62%</span>
                <span class="rp__fibPrice">{{ fmt(fibTargets.w2_62) }}</span>
            </div>
            <div class="rp__fibItem">
                <span class="rp__fibLabel">W3目标162%</span>
                <span class="rp__fibPrice">{{ fmt(fibTargets.w3_162) }}</span>
            </div>
            <div class="rp__fibItem">
                <span class="rp__fibLabel">W3目标262%</span>
                <span class="rp__fibPrice">{{ fmt(fibTargets.w3_262) }}</span>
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

/* 结构信息 */
.rp__structureInfo {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
.rp__structItem {
    font-size: 11px;
    color: var(--text-2);
    padding: 3px 8px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.06);
}

/* 斐波那契网格 */
.rp__fibGrid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-top: 8px;
}
.rp__fibItem {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 4px 8px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.06);
}
.rp__fibLabel {
    font-size: 10px;
    color: var(--text-3);
}
.rp__fibPrice {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    color: rgba(67, 214, 255, 0.9);
}
</style>
