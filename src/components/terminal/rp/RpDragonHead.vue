<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
    t0Signal: { type: Object, default: null },
})

const expanded = ref(false)

const dragonMeta = computed(() => props.t0Signal?.strategyMeta?.dragonHead || null)
</script>

<template>
    <div class="rp__block" v-if="dragonMeta">
        <div class="rp__sectionHeader" @click="expanded = !expanded">
            <span class="rp__blockTitle" style="margin-bottom:0">龙头特征</span>
            <span class="rp__expandIcon" :class="{ 'is-open': expanded }">▸</span>
        </div>
        <div class="rp__dragonScore">
            <span v-for="n in 4" :key="n" class="rp__dragonBlock" :class="{ 'rp__dragonBlock--filled': n <= (dragonMeta.score || 0) }"></span>
            <span class="rp__dragonVal">{{ dragonMeta.score || 0 }}/4</span>
        </div>
        <div class="rp__dragonTags" v-if="expanded">
            <span v-if="dragonMeta.isActive" class="rp__dragonTag">活跃</span>
            <span v-if="dragonMeta.volRatio" class="rp__dragonTag">量比 {{ dragonMeta.volRatio.toFixed(1) }}</span>
            <span v-if="dragonMeta.dailyChange != null" class="rp__dragonTag">涨幅 {{ (dragonMeta.dailyChange * 100).toFixed(1) }}%</span>
            <span v-if="dragonMeta.consecutiveUp" class="rp__dragonTag">连阳 {{ dragonMeta.consecutiveUp }}天</span>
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

/* 龙头评分 */
.rp__dragonScore {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 6px;
}
.rp__dragonBlock {
    width: 20px;
    height: 10px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.06);
}
.rp__dragonBlock--filled {
    background: rgba(240, 180, 41, 0.6);
    border-color: rgba(240, 180, 41, 0.4);
    box-shadow: 0 0 6px rgba(240, 180, 41, 0.2);
}
.rp__dragonVal {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-2);
    margin-left: 6px;
}
.rp__dragonTags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 6px;
}
.rp__dragonTag {
    font-size: 10px;
    padding: 2px 8px;
    border-radius: 4px;
    background: rgba(240, 180, 41, 0.1);
    color: rgba(240, 180, 41, 0.9);
    border: 1px solid rgba(240, 180, 41, 0.2);
    letter-spacing: 0.3px;
}
</style>
