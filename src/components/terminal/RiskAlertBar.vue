<script setup>
defineProps({
    alerts: { type: Array, default: () => [] }
})
</script>

<template>
    <div v-if="alerts.length > 0" class="risk-alert-bar">
        <span class="risk-alert-bar__icon">&#9888;</span>
        <div class="risk-alert-bar__scroll">
            <span v-for="alert in alerts" :key="alert.code" class="risk-alert-bar__item">
                <span class="risk-alert-bar__code">{{ alert.code }}</span>
                <span class="risk-alert-bar__name">{{ alert.name }}</span>
                <span class="risk-alert-bar__reason">{{ alert.reason }}</span>
                <span class="risk-alert-bar__price">@ {{ alert.price?.toFixed(2) }}</span>
            </span>
        </div>
    </div>
</template>

<style scoped>
.risk-alert-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    background: rgba(255, 51, 51, 0.1);
    border-bottom: 1px solid var(--danger, #ff3333);
    font-size: 12px;
    overflow: hidden;
    flex-shrink: 0;
}

.risk-alert-bar__icon {
    color: var(--danger, #ff3333);
    font-size: 14px;
    flex-shrink: 0;
    animation: pulse-warn 2s infinite;
}

@keyframes pulse-warn {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
}

.risk-alert-bar__scroll {
    display: flex;
    gap: 24px;
    overflow-x: auto;
    white-space: nowrap;
    flex: 1;
    scrollbar-width: none;
}
.risk-alert-bar__scroll::-webkit-scrollbar { display: none; }

.risk-alert-bar__item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.risk-alert-bar__code {
    color: var(--text-1, #f0f0f0);
    font-family: var(--font-mono, monospace);
    font-weight: 600;
}

.risk-alert-bar__name {
    color: var(--text-2, #d9d9d9);
}

.risk-alert-bar__reason {
    color: var(--danger, #ff3333);
}

.risk-alert-bar__price {
    color: var(--text-3, #8c8c8c);
    font-family: var(--font-mono, monospace);
}
</style>
