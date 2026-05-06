<template>
    <div class="aq-dashboard">
        <div class="aq-dash-grid">
            <!-- 扫描概览 -->
            <div class="aq-dash-card">
                <h4 class="aq-dash-card-title">扫描概览</h4>
                <div v-if="scanTimestamp" class="aq-dash-stats">
                    <div class="aq-stat">
                        <span class="aq-stat-num aq-stat-num--green">{{ qualifiedCount }}</span>
                        <span class="aq-stat-label">量化特征</span>
                    </div>
                    <div class="aq-stat">
                        <span class="aq-stat-num">{{ unqualifiedCount }}</span>
                        <span class="aq-stat-label">无量化特征</span>
                    </div>
                    <div class="aq-stat">
                        <span class="aq-stat-num">{{ scanResults.total }}</span>
                        <span class="aq-stat-label">全部股票</span>
                    </div>
                    <p class="aq-dash-time">上次扫描: {{ formatTime(scanTimestamp) }}</p>
                </div>
                <div v-else class="aq-dash-empty">尚未进行扫描</div>
            </div>

            <!-- Top 5 高分股 -->
            <div class="aq-dash-card">
                <h4 class="aq-dash-card-title">Top 5 量化高分</h4>
                <div v-if="topStocks.length" class="aq-dash-top">
                    <div v-for="(s, i) in topStocks" :key="s.code" class="aq-dash-top-item">
                        <span class="aq-dash-rank">#{{ i + 1 }}</span>
                        <span class="aq-dash-name">{{ s.name }}</span>
                        <span class="aq-dash-code">{{ s.code }}</span>
                        <span class="aq-dash-score">{{ s.monitorScore }}分</span>
                    </div>
                </div>
                <div v-else class="aq-dash-empty">扫描后显示</div>
            </div>

            <!-- 信号统计 -->
            <div class="aq-dash-card">
                <h4 class="aq-dash-card-title">信号追踪统计</h4>
                <div class="aq-dash-signal-stats">
                    <div class="aq-stat">
                        <span class="aq-stat-num">{{ signalStats.total }}</span>
                        <span class="aq-stat-label">总信号</span>
                    </div>
                    <div class="aq-stat">
                        <span class="aq-stat-num aq-stat-num--green">{{ signalStats.winRate }}</span>
                        <span class="aq-stat-label">胜率</span>
                    </div>
                </div>
            </div>

            <!-- 快捷入口 -->
            <div class="aq-dash-card">
                <h4 class="aq-dash-card-title">快捷操作</h4>
                <div class="aq-dash-shortcuts">
                    <button class="aq-shortcut-btn" @click="$emit('navigate', 'anti-quant')">开始扫描</button>
                    <button class="aq-shortcut-btn" @click="$emit('navigate', 'anti-quant'); $emit('switch-tab', 'deep')">深度分析</button>
                    <button class="aq-shortcut-btn" @click="$emit('navigate', 'watchlist')">查看自选</button>
                    <button class="aq-shortcut-btn" @click="$emit('navigate', 'ai-anti-quant')">AI分析</button>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'
import { useAntiQuant } from '@/composables/useAntiQuant'
import { getSignalStats } from '@/services/signalTracker'

defineEmits(['navigate', 'switch-tab'])
const { scanResults, scanTimestamp, qualifiedCount, unqualifiedCount } = useAntiQuant()

const topStocks = computed(() => {
    const q = scanResults.value.qualified || []
    return [...q].sort((a, b) => b.monitorScore - a.monitorScore).slice(0, 5)
})

const signalStats = computed(() => {
    try {
        const stats = getSignalStats()
        return {
            total: stats?.totalSignals || 0,
            winRate: stats?.winRate ? `${(stats.winRate * 100).toFixed(0)}%` : '0%',
        }
    } catch { return { total: 0, winRate: '0%' } }
})

const formatTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}
</script>

<style scoped>
.aq-dashboard {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-dash-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    flex: 1;
}
.aq-dash-card {
    background: rgba(0, 0, 0, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 14px;
}
.aq-dash-card-title {
    font-size: 13px;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.65);
    margin: 0 0 16px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}
.aq-dash-stats {
    display: flex;
    gap: 24px;
    flex-wrap: wrap;
}
.aq-stat {
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.aq-stat-num {
    font-size: 22px;
    font-weight: 700;
    color: #fff;
    font-family: var(--font-mono);
}
.aq-stat-num--green { color: #52c41a; }
.aq-stat-label {
    font-size: 11px;
    color: rgba(255, 255, 255, 0.45);
}
.aq-dash-time {
    font-size: 11px;
    color: rgba(255, 255, 255, 0.35);
    margin: 12px 0 0;
    width: 100%;
}
.aq-dash-empty {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.3);
    text-align: center;
    padding: 20px 0;
}
.aq-dash-top { display: flex; flex-direction: column; gap: 8px; }
.aq-dash-top-item {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    padding: 6px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.aq-dash-rank { color: #52c41a; font-weight: 600; font-family: var(--font-mono); min-width: 24px; }
.aq-dash-name { color: #fff; flex: 1; }
.aq-dash-code { color: rgba(255, 255, 255, 0.45); font-family: var(--font-mono); font-size: 12px; }
.aq-dash-score { color: #ff4d4f; font-family: var(--font-mono); font-weight: 600; }
.aq-dash-signal-stats { display: flex; gap: 32px; }
.aq-dash-shortcuts {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
}
.aq-shortcut-btn {
    padding: 10px 16px;
    background: rgba(82, 196, 26, 0.1);
    border: 1px solid rgba(82, 196, 26, 0.25);
    border-radius: 6px;
    color: #52c41a;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.15s;
}
.aq-shortcut-btn:hover { background: rgba(82, 196, 26, 0.2); border-color: #52c41a; }
</style>
