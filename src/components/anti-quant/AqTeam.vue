<template>
    <div class="aq-team">
        <div class="aq-team-hero">
            <h2 class="aq-team-title">MOLICA 量化终端</h2>
            <p class="aq-team-subtitle">面向A股散户的智能量化分析系统</p>
        </div>

        <div class="aq-team-grid">
            <!-- 策略引擎概览 -->
            <div class="aq-team-section">
                <h3>8大策略引擎</h3>
                <div class="aq-strategy-list">
                    <div v-for="s in strategies" :key="s.id" class="aq-strategy-card">
                        <div class="aq-strategy-icon">{{ s.icon }}</div>
                        <div class="aq-strategy-info">
                            <span class="aq-strategy-name">{{ s.name }}</span>
                            <span class="aq-strategy-desc">{{ s.desc }}</span>
                        </div>
                        <span class="aq-strategy-status" :class="s.enabled ? 'status-on' : 'status-off'">
                            {{ s.enabled ? 'ON' : 'OFF' }}
                        </span>
                    </div>
                </div>
            </div>

            <!-- 系统统计 -->
            <div class="aq-team-section">
                <h3>系统统计</h3>
                <div class="aq-stats-grid">
                    <div class="aq-stat-card">
                        <span class="aq-stat-num">{{ stats.scanCount }}</span>
                        <span class="aq-stat-label">累计扫描</span>
                    </div>
                    <div class="aq-stat-card">
                        <span class="aq-stat-num">{{ stats.analyzeCount }}</span>
                        <span class="aq-stat-label">分析股票</span>
                    </div>
                    <div class="aq-stat-card">
                        <span class="aq-stat-num">{{ stats.signalCount }}</span>
                        <span class="aq-stat-label">信号发出</span>
                    </div>
                    <div class="aq-stat-card">
                        <span class="aq-stat-num">{{ stats.daysActive }}</span>
                        <span class="aq-stat-label">运行天数</span>
                    </div>
                </div>
            </div>

            <!-- 技术栈 -->
            <div class="aq-team-section">
                <h3>技术栈</h3>
                <div class="aq-tech-list">
                    <span v-for="t in techStack" :key="t" class="aq-tech-tag">{{ t }}</span>
                </div>
            </div>

            <!-- 版本信息 -->
            <div class="aq-team-section">
                <h3>版本信息</h3>
                <div class="aq-version-info">
                    <div class="aq-version-row"><span>版本</span><span>v2.0.0</span></div>
                    <div class="aq-version-row"><span>框架</span><span>Vue 3 Composition API</span></div>
                    <div class="aq-version-row"><span>AI引擎</span><span>DeepSeek R1</span></div>
                    <div class="aq-version-row"><span>数据源</span><span>东方财富 / 新浪财经</span></div>
                    <div class="aq-version-row"><span>策略引擎</span><span>贝叶斯信号融合 + Z-score</span></div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'
import { STRATEGY_REGISTRY } from '@/strategies/index'

const strategies = computed(() => {
    const icons = {
        trendClassifier: '📈', volumePatterns: '📊', candlestick: '🕯️', boxOscillation: '📦',
        chanTheory: '🔗', elliottWave: '🌊', sentimentCycle: '🧠', dragonHead: '🐉',
    }
    const descs = {
        trendClassifier: '趋势方向与强度分级', volumePatterns: '量价背离与突破确认',
        candlestick: '经典K线反转/持续形态', boxOscillation: '箱体震荡区间突破',
        chanTheory: '缠论分型与买卖点', elliottWave: 'Elliott波浪浪型识别',
        sentimentCycle: '市场情绪周期判断', dragonHead: '板块龙头股强势追踪',
    }
    return Object.entries(STRATEGY_REGISTRY).map(([id, config]) => ({
        id, name: config.name, enabled: config.enabled,
        icon: icons[id] || '⚡', desc: descs[id] || '',
    }))
})

const stats = computed(() => {
    try {
        const scanCount = parseInt(localStorage.getItem('molica_aq_scan_count') || '0')
        const analyzeCount = parseInt(localStorage.getItem('molica_aq_analyze_count') || '0')
        const signalCount = parseInt(localStorage.getItem('molica_signal_count') || '0')
        const firstUse = localStorage.getItem('molica_first_use')
        const daysActive = firstUse ? Math.ceil((Date.now() - parseInt(firstUse)) / 86400000) : 1
        return { scanCount, analyzeCount, signalCount, daysActive }
    } catch { return { scanCount: 0, analyzeCount: 0, signalCount: 0, daysActive: 1 } }
})

const techStack = ['Vue 3', 'Composition API', 'ECharts', 'DeepSeek API', 'JSONP', 'LocalStorage', 'Vitest', 'Webpack']
</script>

<style scoped>
.aq-team {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-team-hero {
    text-align: center;
    padding: 16px 0 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    margin-bottom: 12px;
    flex-shrink: 0;
}
.aq-team-title {
    font-size: 20px;
    font-weight: 700;
    color: #52c41a;
    margin: 0 0 8px;
    letter-spacing: 2px;
}
.aq-team-subtitle {
    font-size: 14px;
    color: rgba(255, 255, 255, 0.45);
    margin: 0;
}
.aq-team-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
}
.aq-team-section {
    background: rgba(0, 0, 0, 0.15);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 8px;
    padding: 12px;
}
.aq-team-section h3 {
    font-size: 14px;
    color: rgba(255, 255, 255, 0.65);
    margin: 0 0 16px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}
.aq-strategy-list { display: flex; flex-direction: column; gap: 8px; }
.aq-strategy-card {
    display: flex; align-items: center; gap: 10px;
    padding: 6px 10px; background: rgba(0, 0, 0, 0.2); border-radius: 6px;
}
.aq-strategy-icon { font-size: 18px; }
.aq-strategy-info { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.aq-strategy-name { font-size: 13px; color: #fff; font-weight: 500; }
.aq-strategy-desc { font-size: 11px; color: rgba(255, 255, 255, 0.4); }
.aq-strategy-status { font-size: 10px; font-weight: 700; font-family: var(--font-mono); padding: 2px 8px; border-radius: 3px; }
.status-on { background: rgba(82, 196, 26, 0.15); color: #52c41a; }
.status-off { background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.35); }
.aq-stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.aq-stat-card { background: rgba(0, 0, 0, 0.2); border-radius: 8px; padding: 16px; text-align: center; display: flex; flex-direction: column; gap: 4px; }
.aq-stat-num { font-size: 18px; font-weight: 700; color: #52c41a; font-family: var(--font-mono); }
.aq-stat-label { font-size: 11px; color: rgba(255, 255, 255, 0.45); }
.aq-tech-list { display: flex; flex-wrap: wrap; gap: 8px; }
.aq-tech-tag { padding: 4px 12px; background: rgba(82, 196, 26, 0.08); border: 1px solid rgba(82, 196, 26, 0.2); border-radius: 12px; font-size: 12px; color: rgba(255, 255, 255, 0.65); }
.aq-version-info { display: flex; flex-direction: column; gap: 6px; }
.aq-version-row { display: flex; justify-content: space-between; font-size: 12px; padding: 4px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }
.aq-version-row span:first-child { color: rgba(255, 255, 255, 0.45); }
.aq-version-row span:last-child { color: rgba(255, 255, 255, 0.75); font-family: var(--font-mono); }
</style>
