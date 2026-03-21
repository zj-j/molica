import { ref, watch, onUnmounted } from 'vue'

/**
 * useSignalAlerts
 * 信号变化检测、toast队列、信号历史、音频提示
 */
export function useSignalAlerts(t0Signal, currentCode) {
    const signalHistory = ref(
        JSON.parse(localStorage.getItem('molica_signal_history') || '[]')
    )
    const toastQueue = ref([])
    const audioEnabled = ref(localStorage.getItem('molica_audio_enabled') === 'true')

    const pendingTimers = new Set()

    watch(audioEnabled, (v) => localStorage.setItem('molica_audio_enabled', String(v)))

    // Signal change detection
    let lastAction = null
    watch(t0Signal, (newVal) => {
        if (!newVal || newVal.action === 'HOLD') {
            lastAction = newVal?.action || null
            return
        }
        if (newVal.action === lastAction) return
        lastAction = newVal.action

        const entry = {
            id: Date.now(),
            action: newVal.action,
            confidence: newVal.confidence || 0,
            message: newVal.message || '',
            time: new Date().toISOString(),
            code: currentCode.value || '',
            stopPrice: newVal.stopPrice || null,
        }

        // History (bounded, immutable)
        signalHistory.value = [entry, ...signalHistory.value].slice(0, 100)
        try {
            localStorage.setItem('molica_signal_history', JSON.stringify(signalHistory.value))
        } catch { /* quota exceeded */ }

        // Toast queue (max 5)
        toastQueue.value = [...toastQueue.value, entry].slice(-5)

        // Auto-dismiss after 4s
        const timerId = setTimeout(() => {
            dismissToast(entry.id)
            pendingTimers.delete(timerId)
        }, 4000)
        pendingTimers.add(timerId)

        // Audio
        if (audioEnabled.value) playBeep(newVal.action)
    })

    const dismissToast = (id) => {
        toastQueue.value = toastQueue.value.filter(t => t.id !== id)
    }

    const clearHistory = () => {
        signalHistory.value = []
        localStorage.removeItem('molica_signal_history')
    }

    const playBeep = (action) => {
        try {
            const ctx = new AudioContext()
            const osc = ctx.createOscillator()
            const gain = ctx.createGain()
            osc.connect(gain)
            gain.connect(ctx.destination)
            osc.frequency.value = action === 'BUY' ? 880 : 440
            gain.gain.setValueAtTime(0.3, ctx.currentTime)
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
            osc.start(ctx.currentTime)
            osc.stop(ctx.currentTime + 0.4)
        } catch { /* AudioContext blocked */ }
    }

    onUnmounted(() => {
        for (const id of pendingTimers) clearTimeout(id)
        pendingTimers.clear()
    })

    return {
        signalHistory,
        toastQueue,
        audioEnabled,
        dismissToast,
        clearHistory,
    }
}
