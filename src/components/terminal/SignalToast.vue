<script setup>
defineProps({
    toastQueue: { type: Array, default: () => [] }
})
const emit = defineEmits(['dismiss'])
</script>

<template>
    <div class="signal-toast-container">
        <TransitionGroup name="toast">
            <div
                v-for="toast in toastQueue"
                :key="toast.id"
                class="signal-toast"
                :data-action="toast.action.toLowerCase()"
                @click="emit('dismiss', toast.id)"
            >
                <div class="signal-toast__icon">{{ toast.action === 'BUY' ? '▲' : '▼' }}</div>
                <div class="signal-toast__body">
                    <div class="signal-toast__title">
                        <span class="signal-toast__code">{{ toast.code }}</span>
                        <span class="signal-toast__action">{{ toast.action }}</span>
                    </div>
                    <div class="signal-toast__msg">{{ toast.message || '' }}</div>
                    <div class="signal-toast__conf">{{ Math.round((toast.confidence || 0) * 100) }}% 置信</div>
                </div>
                <button class="signal-toast__close" @click.stop="emit('dismiss', toast.id)">&times;</button>
            </div>
        </TransitionGroup>
    </div>
</template>

<style scoped>
.signal-toast-container {
    position: fixed;
    top: 72px;
    right: 20px;
    z-index: 9000;
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: none;
}

.signal-toast {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 16px;
    border-radius: 8px;
    background: rgba(20, 20, 20, 0.95);
    backdrop-filter: blur(12px);
    border: 1px solid var(--border, #333);
    cursor: pointer;
    min-width: 280px;
    max-width: 420px;
    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.5);
}

.signal-toast[data-action="buy"] {
    border-color: var(--success, #00cc00);
    box-shadow: 0 0 16px rgba(0, 204, 0, 0.2);
}

.signal-toast[data-action="sell"] {
    border-color: var(--danger, #ff3333);
    box-shadow: 0 0 16px rgba(255, 51, 51, 0.2);
}

.signal-toast__icon {
    font-size: 20px;
    width: 28px;
    text-align: center;
    flex-shrink: 0;
}

[data-action="buy"] .signal-toast__icon { color: var(--success, #00cc00); }
[data-action="sell"] .signal-toast__icon { color: var(--danger, #ff3333); }

.signal-toast__body {
    flex: 1;
    min-width: 0;
}

.signal-toast__title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 700;
}

.signal-toast__code {
    color: var(--text-1, #f0f0f0);
    font-family: var(--font-mono, monospace);
    font-size: 14px;
}

.signal-toast__action {
    font-size: 13px;
    padding: 1px 6px;
    border-radius: 3px;
}

[data-action="buy"] .signal-toast__action {
    background: rgba(0, 204, 0, 0.15);
    color: var(--success, #00cc00);
}
[data-action="sell"] .signal-toast__action {
    background: rgba(255, 51, 51, 0.15);
    color: var(--danger, #ff3333);
}

.signal-toast__msg {
    color: var(--text-3, #8c8c8c);
    font-size: 12px;
    margin-top: 2px;
    white-space: normal;
    word-break: break-all;
    line-height: 1.4;
    max-height: 2.8em;
    overflow: hidden;
}

.signal-toast__conf {
    color: var(--text-3, #8c8c8c);
    font-size: 11px;
    font-family: var(--font-mono, monospace);
}

.signal-toast__close {
    background: none;
    border: none;
    color: var(--text-3, #8c8c8c);
    font-size: 18px;
    cursor: pointer;
    padding: 0 4px;
    flex-shrink: 0;
}

/* TransitionGroup animations */
.toast-enter-active { transition: all 0.3s ease-out; }
.toast-leave-active { transition: all 0.2s ease-in; }
.toast-enter-from { opacity: 0; transform: translateX(60px); }
.toast-leave-to { opacity: 0; transform: translateX(60px); }
.toast-move { transition: transform 0.3s ease; }
</style>
