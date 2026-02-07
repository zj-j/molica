<script setup>
import { computed, defineProps } from 'vue'

const props = defineProps({
    signal: {
        type: Object,
        default: null
    }
})

// UI Helpers
const badgeClass = computed(() => {
    if (!props.signal) return ''
    return props.signal.action === 'BUY' ? 'bg-red' : 'bg-green'
})

const actionText = computed(() => {
    if (!props.signal) return ''
    return props.signal.action === 'BUY' ? '做多信号 (BUY)' : '做空信号 (SELL)'
})

const formatConf = (val) => (val * 100).toFixed(0) + '%'
</script>

<template>
    <div class="panel-section">
        <h3>T+0 实时雷达 (QUANT STRATEGY)</h3>
        <div v-if="signal && signal.action !== 'HOLD'" class="t0-active-box">
            <div class="t0-badge" :class="badgeClass">
                {{ actionText }}
            </div>
            <div class="t0-reason">{{ signal.message }}</div>
            <div class="t0-conf">Confidence: {{ formatConf(signal.confidence) }} | Type: {{ signal.type }}</div>
        </div>
        <div v-else class="t0-hold">
            <span class="pulse">●</span> 策略监控中... (无信号)
        </div>
    </div>
</template>

<style scoped>
.panel-section {
    flex: 1;
    border-right: 1px solid #333;
    padding: 16px;
    background: #000;
}
.panel-section h3 {
    margin: 0 0 12px 0;
    font-size: 12px;
    color: #666;
    font-weight: normal;
}

/* T+0 Signal Styles */
.t0-active-box {
    background: rgba(255, 255, 255, 0.05);
    padding: 10px;
    border-radius: 4px;
    border: 1px solid #444;
    animation: flash 1s;
}
.t0-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 2px;
    font-size: 12px;
    font-weight: bold;
    color: #000;
    margin-bottom: 6px;
}
.bg-red {
    background: #ff4d4f;
}
.bg-green {
    background: #52c41a;
}
.t0-reason {
    color: #fff;
    font-size: 13px;
    margin-bottom: 4px;
}
.t0-conf {
    color: #666;
    font-size: 10px;
    font-family: "Consolas", monospace;
}
.t0-hold {
    color: #666;
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 0;
}
.pulse {
    color: #52c41a;
    animation: pulse 2s infinite;
}
@keyframes pulse {
    0% {
        opacity: 0.5;
    }
    50% {
        opacity: 1;
    }
    100% {
        opacity: 0.5;
    }
}
@keyframes flash {
    0% {
        background: rgba(255, 255, 255, 0.2);
    }
    100% {
        background: rgba(255, 255, 255, 0.05);
    }
}
</style>
