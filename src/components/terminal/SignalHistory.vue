<script setup>
import { ref } from 'vue'
import { fmt } from '@/utils/format'

const props = defineProps({
    history: { type: Array, default: () => [] },
    audioEnabled: { type: Boolean, default: false },
})

const emit = defineEmits(['toggleAudio', 'clearHistory'])

function formatTime(iso) {
    if (!iso) return '--'
    const d = new Date(iso)
    return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// 展开/收起单条历史记录
const expandedIds = ref(new Set())
function toggleExpand(id) {
    const s = new Set(expandedIds.value)
    if (s.has(id)) s.delete(id)
    else s.add(id)
    expandedIds.value = s
}
</script>

<template>
    <section class="sh">
        <header class="sh__header">
            <span class="sh__title">信号历史</span>
            <div class="sh__actions">
                <button class="sh__btn" @click="emit('toggleAudio')" :title="audioEnabled ? '关闭音效' : '开启音效'">
                    {{ audioEnabled ? '🔔' : '🔇' }}
                </button>
                <button class="sh__btn sh__btn--danger" @click="emit('clearHistory')" title="清空历史">清空</button>
            </div>
        </header>

        <div v-if="history.length === 0" class="sh__empty">
            暂无信号记录。<br/>分时模式下等待策略触发。
        </div>

        <div v-else class="sh__list">
            <div
                v-for="item in history"
                :key="item.id"
                class="sh__item"
                :data-action="item.action?.toLowerCase()"
                @click="toggleExpand(item.id)"
            >
                <div class="sh__row">
                    <span class="sh__badge" :class="item.action === 'BUY' ? 'sh__badge--buy' : 'sh__badge--sell'">
                        {{ item.action }}
                    </span>
                    <span class="sh__code">{{ item.code }}</span>
                    <span class="sh__time">{{ formatTime(item.time) }}</span>
                </div>
                <div class="sh__row sh__row--detail">
                    <span class="sh__conf">{{ Math.round((item.confidence || 0) * 100) }}%</span>
                    <span class="sh__msg" :class="{'sh__msg--expanded': expandedIds.has(item.id)}">{{ item.message || '' }}</span>
                </div>
                <div v-if="item.stopPrice" class="sh__row sh__row--stop">
                    止损: <span class="sh__stop-val">{{ fmt(item.stopPrice) }}</span>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped>
.sh {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
}

.sh__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    border-bottom: 1px solid var(--border, #333);
    flex-shrink: 0;
}

.sh__title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-1, #f0f0f0);
}

.sh__actions {
    display: flex;
    gap: 6px;
}

.sh__btn {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border, #333);
    color: var(--text-2, #d9d9d9);
    border-radius: 4px;
    padding: 2px 8px;
    font-size: 12px;
    cursor: pointer;
}

.sh__btn--danger {
    color: var(--danger, #ff3333);
    border-color: rgba(255, 51, 51, 0.3);
}

.sh__empty {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    color: var(--text-3, #8c8c8c);
    font-size: 12px;
    line-height: 1.8;
    padding: 40px 20px;
}

.sh__list {
    flex: 1;
    overflow-y: auto;
    padding: 8px 0;
}

.sh__item {
    padding: 8px 14px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.04);
    cursor: pointer;
}

.sh__item:hover {
    background: rgba(255, 255, 255, 0.02);
}

.sh__row {
    display: flex;
    align-items: center;
    gap: 8px;
}

.sh__row--detail {
    margin-top: 3px;
}

.sh__row--stop {
    margin-top: 2px;
    font-size: 11px;
    color: var(--text-3, #8c8c8c);
}

.sh__badge {
    font-size: 11px;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 3px;
}

.sh__badge--buy {
    background: rgba(0, 204, 0, 0.15);
    color: var(--success, #00cc00);
}

.sh__badge--sell {
    background: rgba(255, 51, 51, 0.15);
    color: var(--danger, #ff3333);
}

.sh__code {
    font-family: var(--font-mono, monospace);
    font-size: 13px;
    font-weight: 600;
    color: var(--text-1, #f0f0f0);
}

.sh__time {
    font-size: 11px;
    color: var(--text-3, #8c8c8c);
    font-family: var(--font-mono, monospace);
    margin-left: auto;
}

.sh__conf {
    font-size: 11px;
    color: var(--accent, #43d6ff);
    font-family: var(--font-mono, monospace);
    min-width: 28px;
}

.sh__msg {
    font-size: 11px;
    color: var(--text-3, #8c8c8c);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
}
.sh__msg--expanded {
    white-space: normal;
    word-break: break-all;
    line-height: 1.4;
}

.sh__stop-val {
    color: var(--danger, #ff3333);
    font-family: var(--font-mono, monospace);
}
</style>
