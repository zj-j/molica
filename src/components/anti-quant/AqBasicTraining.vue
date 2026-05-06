<template>
    <div class="aq-basic">
        <div class="aq-control">
            <span class="aq-control-label">上市数量：</span>
            <select v-model="marketFilter" class="aq-control-select">
                <option value="all">全部市场</option>
                <option value="sh">沪市</option>
                <option value="sz">深市</option>
            </select>
            <button class="aq-control-btn" @click="handleScan" :disabled="scanning">
                {{ scanning ? '扫描中...' : '开始扫描' }}
            </button>
            <span class="aq-control-hint">根据成交量、换手率、价格波动等特征识别量化交易</span>
        </div>

        <div class="aq-progress">
            <div class="aq-progress-row">
                <span class="aq-progress-label">扫描进度：</span>
                <span class="aq-progress-value">{{ scanProgress.current }} / {{ scanProgress.total }}</span>
            </div>
            <div class="aq-progress-bar-container">
                <div class="aq-progress-bar">
                    <div class="aq-progress-bar-fill" :class="{ scanning }" :style="{ width: progress + '%' }"></div>
                </div>
            </div>
            <div class="aq-progress-row">
                <span class="aq-progress-label">正在扫描：</span>
                <span class="aq-progress-stock">{{ scanProgress.stockName }}</span>
            </div>
        </div>

        <div v-if="scanTimestamp" class="aq-scan-info">
            上次扫描: {{ formatTime(scanTimestamp) }} | 共 {{ scanResults.total }} 只
        </div>

        <div class="aq-cards">
            <div class="aq-card" @click="$router.push({ name: 'anti-quant-qualified' })">
                <div class="aq-card-num">{{ qualifiedCount }}</div>
                <div class="aq-card-label">符合量化公式</div>
            </div>
            <div class="aq-card" @click="$router.push({ name: 'anti-quant-unqualified' })">
                <div class="aq-card-num aq-card-num--gray">{{ unqualifiedCount }}</div>
                <div class="aq-card-label">无明显量化特征</div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAntiQuant } from '@/composables/useAntiQuant'

const { scanning, scanProgress, scanResults, scanTimestamp, qualifiedCount, unqualifiedCount, startScan } = useAntiQuant()
const marketFilter = ref('all')

const progress = computed(() => {
    if (!scanProgress.value.total) return 0
    return Math.round((scanProgress.value.current / scanProgress.value.total) * 100)
})

const handleScan = () => startScan()

const formatTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}
</script>

<style scoped>
.aq-basic {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-control {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
}
.aq-control-label {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.65);
}
.aq-control-select {
    padding: 6px 12px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    color: #fff;
    font-size: 13px;
}
.aq-control-btn {
    padding: 6px 20px;
    background: #52c41a;
    border: none;
    border-radius: 4px;
    color: #000;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}
.aq-control-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.aq-control-hint {
    margin-left: auto;
    font-size: 12px;
    color: rgba(255, 255, 255, 0.45);
}
.aq-progress { margin-bottom: 12px; }
.aq-progress-row {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
}
.aq-progress-label {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.65);
}
.aq-progress-value {
    margin-left: auto;
    font-size: 13px;
    color: #fff;
    font-family: var(--font-mono);
}
.aq-progress-bar-container { margin-bottom: 12px; }
.aq-progress-bar {
    width: 100%;
    height: 20px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 4px;
    overflow: hidden;
}
.aq-progress-bar-fill {
    height: 100%;
    background: linear-gradient(90deg, #52c41a, #95de64);
    transition: width 0.4s ease;
}
.aq-progress-bar-fill.scanning {
    background: linear-gradient(90deg, #52c41a, #95de64, #52c41a);
    background-size: 200% 100%;
    animation: shimmer 1.2s linear infinite;
}
@keyframes shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
}
.aq-progress-stock {
    font-size: 13px;
    color: #fff;
}
.aq-scan-info {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.45);
    margin-bottom: 8px;
}
.aq-cards {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
    max-width: 900px;
    flex: 1;
}
.aq-card {
    padding: 24px 32px;
    background: rgba(0, 0, 0, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    overflow: hidden;
}
.aq-card:hover {
    border-color: #52c41a;
    background: rgba(82, 196, 26, 0.05);
}
.aq-card-num {
    font-size: 48px;
    font-weight: 700;
    color: #52c41a;
    font-family: var(--font-mono);
    line-height: 1;
    margin-bottom: 8px;
}
.aq-card-num--gray { color: rgba(255, 255, 255, 0.25); }
.aq-card-label {
    font-size: 14px;
    color: rgba(255, 255, 255, 0.65);
}
</style>
