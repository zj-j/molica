<template>
    <div class="aq-nav">
        <button
            v-for="item in NAV_ITEMS"
            :key="item.id"
            class="aq-nav-item"
            :class="{ 'aq-nav-item--active': modelValue === item.id }"
            @click="$emit('update:modelValue', item.id)"
        >{{ item.label }}</button>
    </div>
</template>

<script setup>
defineProps({
    modelValue: { type: String, default: 'anti-quant' },
})
defineEmits(['update:modelValue'])

const NAV_ITEMS = [
    { id: 'dashboard',     label: '仪表盘' },
    { id: 'ai-anti-quant', label: 'AI\u00b7反量化' },
    { id: 'ai-formula',    label: 'AI选股公式' },
    { id: 'ai-model',      label: 'AI模型公式' },
    { id: 'ai-sector',     label: 'AI板块王' },
    { id: 'ai-industry',   label: 'AI行业扫描' },
    { id: 'ai-premarket',  label: 'AI早盘预测' },
    { id: 'ai-team',       label: 'AI团队' },
    { id: 'claw-analysis', label: '白爪Claw分析' },
    { id: 'anti-quant',    label: '反量化' },
    { id: 'watchlist',     label: '自选股' },
]
</script>

<style scoped>
.aq-nav {
    display: flex;
    gap: 6px;
    padding: 6px 24px;
    background: rgba(0, 0, 0, 0.2);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    overflow-x: auto;
    flex-shrink: 0;
}
.aq-nav-item {
    padding: 4px 12px;
    background: transparent;
    border: none;
    color: rgba(255, 255, 255, 0.6);
    font-size: 12px;
    white-space: nowrap;
    cursor: pointer;
    border-radius: 4px;
    transition: all 0.15s;
}
.aq-nav-item:hover {
    color: rgba(255, 255, 255, 0.85);
    background: rgba(255, 255, 255, 0.05);
}
.aq-nav-item--active {
    background: #52c41a;
    color: #000;
    font-weight: 600;
}
</style>
