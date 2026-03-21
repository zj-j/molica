<script>
export default { name: 'StockTerminal' }
</script>

<script setup>
import { ref, computed, onMounted, onUnmounted, onActivated, onDeactivated, watch } from 'vue'
import { useMarketData } from '@/composables/useMarketData'
import { useSidebarData } from '@/composables/useSidebarData'
import { useSidebarLayout } from '@/composables/useSidebarLayout'
import { useChartRenderer } from '@/composables/useChartRenderer'
import { useAIAnalysis } from '@/composables/useAIAnalysis'
import { useT0Signal } from '@/composables/useT0Signal'
import { useSignalAlerts } from '@/composables/useSignalAlerts'
import { getDeltaClass } from '@/utils/format'
import ResearchPanel from './terminal/ResearchPanel.vue'
import AIAnalysisModal from './terminal/AIAnalysisModal.vue'
import PositionModal from './terminal/PositionModal.vue'
import RiskConfigModal from './terminal/RiskConfigModal.vue'
import NewsPanel from './terminal/NewsPanel.vue'
import SignalToast from './terminal/SignalToast.vue'
import RiskAlertBar from './terminal/RiskAlertBar.vue'
import SignalHistory from './terminal/SignalHistory.vue'

// --- State Management ---
const chartRef = ref(null)
const activePeriod = ref('min')
const searchInput = ref('')
const showPositionModal = ref(false)
const showRiskConfig = ref(false)
const rightTab = ref('research')

// Chart Indicators Config
const chartConfig = ref({
    main: 'MA',
    sub: 'VOL'
})

const statusMap = {
    CLOSED: { text: '已休市 (CLOSED)', color: '#8c8c8c' },
    PRE: { text: '盘前竞价 (PRE)', color: '#faad14' },
    TRADING: { text: '交易中 (LIVE)', color: '#52c41a' },
    BREAK: { text: '午间休盘 (BREAK)', color: '#1890ff' }
}

// --- Composables ---
const {
    watchlist,
    holdings,
    currentCode,
    currentStock,
    klineData,
    marketStatus,
    switchStock,
    startPolling,
    stopPolling,
    searchAndAddStock,
    updateHolding,
    setRiskConfig,
    riskAlerts,
} = useMarketData()

const {
    marketGroups,
    macroNews: sidebarMacroNews,
    stockNews: sidebarStockNews,
    stockAnnouncements: sidebarStockAnnouncements,
    industryNews: sidebarIndustryNews,
    newsLoading: sidebarNewsLoading,
    setNewsStockCode,
    ensureMarketData,
} = useSidebarData(currentCode)

const {
    rightDock,
    toggleRightDock,
} = useSidebarLayout()

const {
    showAIModal,
    isAnalyzing,
    aiReport,
    hackerLines,
    startAIAnalysis,
} = useAIAnalysis({
    currentStock,
    currentCode,
    klineData,
    activePeriod,
    sidebarStockNews,
    sidebarMacroNews,
    marketGroups,
})

const { t0Signal } = useT0Signal({ klineData, activePeriod })

const { chartError, retryChart, triggerForceFullRender } = useChartRenderer({
    chartRef,
    klineData,
    activePeriod,
    chartConfig,
    aiReport,
    currentStock,
    t0Signal,
})

const {
    signalHistory,
    toastQueue,
    audioEnabled,
    dismissToast,
    clearHistory,
} = useSignalAlerts(t0Signal, currentCode)

// --- Actions ---
const openPositionEdit = () => {
    if (!currentStock.value) return
    showPositionModal.value = true
}

const handleResearchRefresh = async () => {
    if (!currentCode.value) return
    await switchStock(currentCode.value, activePeriod.value)
    startAIAnalysis(true, true)
}

const handleSearch = async () => {
    if (!searchInput.value) return
    const stock = await searchAndAddStock(searchInput.value)
    if (stock) {
        await switchStock(stock.code)
    } else {
        alert('未找到该股票，请输入正确的6位代码')
    }
    searchInput.value = ''
}

// --- Computed ---
const existingHolding = computed(() =>
    holdings.value.find(h => h.code === currentStock.value?.code) || null
)

// --- Lifecycle (KeepAlive compatible) ---
onMounted(() => {
    if (watchlist.value.length > 0 && !currentCode.value) {
        switchStock(watchlist.value[0].code)
    }
    startPolling()
    ensureMarketData()
})

onActivated(() => {
    startPolling()
})

onDeactivated(() => {
    stopPolling()
})

onUnmounted(() => {
    stopPolling()
})

// --- Watchers ---
watch(currentCode, () => {
    triggerForceFullRender()
    startAIAnalysis(false, true)
})

watch([activePeriod], async () => {
    await switchStock(currentCode.value, activePeriod.value)
    aiReport.value = null
    t0Signal.value = null
})

</script>

<template>
    <div class="workspace">
        <!-- Risk Alert Bar -->
        <RiskAlertBar :alerts="riskAlerts" />
        <!-- Header -->
        <header class="top-bar">
                <div class="top-left">
                    <div class="market-badge" v-if="marketStatus" :class="marketStatus.toLowerCase()">
                        <span class="dot"></span>
                        <span class="text">{{ statusMap[marketStatus]?.text || 'OFFLINE' }}</span>
                    </div>
                </div>
                <div class="stock-display">
                    <h1 v-if="currentStock">
                        {{ currentStock.code }} <span :class="getDeltaClass(currentStock.price, currentStock.preClose)">{{ currentStock.name }}</span>
                    </h1>
                    <h1 v-else class="placeholder">请选择资产</h1>
                </div>

                <div class="controls">
                    <div class="period-selector">
                        <button :class="{active: activePeriod === 'min'}" @click="activePeriod = 'min'">分时</button>
                        <button :class="{active: activePeriod === 'day'}" @click="activePeriod = 'day'">日K</button>
                        <button :class="{active: activePeriod === 'week'}" @click="activePeriod = 'week'">周K</button>
                    </div>
                    <button class="ai-btn" @click="startAIAnalysis" :disabled="isAnalyzing" :class="{ 'btn-loading': isAnalyzing }">
                        <span class="icon">⚡</span> {{ isAnalyzing ? '分析中...' : '风险扫描' }}
                    </button>
                    <button class="ai-btn" style="background: #2a1215; border-color: #5c0011; color: #ffccc7;" @click="openPositionEdit">
                        <span class="icon">📝</span> 记账
                    </button>
                    <button class="ai-btn" style="background: #0d1f2d; border-color: #0e4775; color: #43d6ff;" @click="showRiskConfig = true">
                        <span class="icon">⚙</span> 风控参数
                    </button>
                    <div class="search-wrap">
                        <input v-model="searchInput" @keyup.enter="handleSearch" placeholder="搜索股票代码/名称..." />
                    </div>
                </div>
            </header>

            <!-- Chart Toolbar (New Feature B) -->
            <div class="chart-toolbar" v-if="activePeriod !== 'min'">
                <div class="group">
                    <span class="label">主图:</span>
                    <button :class="{active: chartConfig.main === 'MA'}" @click="chartConfig.main = 'MA'">MA</button>
                    <button :class="{active: chartConfig.main === 'BOLL'}" @click="chartConfig.main = 'BOLL'">BOLL</button>
                    <button :class="{active: chartConfig.main === 'NONE'}" @click="chartConfig.main = 'NONE'">隐藏</button>
                </div>
                <div class="group">
                    <span class="label">副图:</span>
                    <button :class="{active: chartConfig.sub === 'VOL'}" @click="chartConfig.sub = 'VOL'">VOL</button>
                    <button :class="{active: chartConfig.sub === 'MACD'}" @click="chartConfig.sub = 'MACD'">MACD</button>
                    <button :class="{active: chartConfig.sub === 'KDJ'}" @click="chartConfig.sub = 'KDJ'">KDJ</button>
                </div>
            </div>

            <!-- Workspace Split: Main + Right Research Panel -->
            <div class="workspace-split" :class="{ 'dock-collapsed': rightDock.collapsed }">
                <section class="workspace-main">
                    <!-- Chart Container -->
                    <div class="chart-wrapper">
                        <div v-if="chartError" class="chart-error-fallback">
                            <p class="chart-error-msg">{{ chartError }}</p>
                            <button class="chart-retry-btn" @click="retryChart">重试</button>
                        </div>
                        <div v-else ref="chartRef" class="chart-canvas"></div>
                    </div>
                    <!-- News Panel -->
                    <div class="context-panel">
                        <NewsPanel
                            :macroNews="sidebarMacroNews"
                            :stockNews="sidebarStockNews"
                            :stockAnnouncements="sidebarStockAnnouncements"
                            :industryNews="sidebarIndustryNews"
                            :currentStockName="currentStock?.name || ''"
                            :loading="sidebarNewsLoading"
                            @refresh="setNewsStockCode(currentCode)"
                        />
                    </div>
                </section>

                <aside v-if="!rightDock.collapsed" class="right-dock" aria-label="研究面板">
                    <div class="right-dock-tabs">
                        <button :class="{ active: rightTab === 'research' }" @click="rightTab = 'research'">研究</button>
                        <button :class="{ active: rightTab === 'history' }" @click="rightTab = 'history'">历史</button>
                    </div>
                    <div class="right-dock-inner">
                        <ResearchPanel v-show="rightTab === 'research'" :currentStock="currentStock" :marketStatus="marketStatus" :t0Signal="t0Signal" :aiReport="aiReport" :klineData="klineData" :isAnalyzing="isAnalyzing" @refresh="handleResearchRefresh" />
                        <SignalHistory v-show="rightTab === 'history'" :history="signalHistory" :audioEnabled="audioEnabled" @toggleAudio="audioEnabled = !audioEnabled" @clearHistory="clearHistory" />
                    </div>
                </aside>

                <button v-else class="dock-toggle dock-toggle-collapsed" type="button" @click="toggleRightDock" title="展开研究面板" aria-label="展开研究面板">
                    研究
                </button>
            </div>

        <AIAnalysisModal
            :show="showAIModal"
            :isAnalyzing="isAnalyzing"
            :aiReport="aiReport"
            :hackerLines="hackerLines"
            @close="showAIModal = false"
            @refresh="startAIAnalysis(true)"
        />

        <PositionModal
            :show="showPositionModal"
            :stock="currentStock"
            :existingHolding="existingHolding"
            @close="showPositionModal = false"
            @save="({ code, cost, amount }) => { updateHolding(code, cost, amount); showPositionModal = false }"
        />
        <RiskConfigModal
            v-if="showRiskConfig"
            @close="showRiskConfig = false"
            @save="(cfg) => { setRiskConfig(cfg); showRiskConfig = false }"
        />

        <!-- Signal Toast Notifications -->
        <SignalToast :toastQueue="toastQueue" @dismiss="dismissToast" />
    </div>
</template>

<style scoped>
/* AESTHETIC: restrained cyber terminal (global tokens in theme.css) */

/* Global Scrollbar Hiding */
::-webkit-scrollbar {
    display: none;
}
* {
    -ms-overflow-style: none;
    scrollbar-width: none;
}

/* Main Workspace */
.workspace {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    height: 100%;
    overflow: hidden;
}

.workspace-split {
    flex: 1;
    display: flex;
    min-height: 0;
    min-width: 0;
    gap: var(--gap-3);
    position: relative;
}

.dock-toggle {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 3;

    height: 28px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid rgba(120, 180, 255, 0.25);
    background: rgba(0, 0, 0, 0.35);
    backdrop-filter: var(--blur);
    color: var(--text-2);
    font-size: 12px;
    cursor: pointer;
}
.dock-toggle:hover {
    color: var(--text-1);
    border-color: rgba(67, 214, 255, 0.45);
    box-shadow: 0 0 0 2px rgba(67, 214, 255, 0.12);
}

.right-dock {
    position: relative;
    display: flex;
    flex-direction: column;
}

.right-dock-tabs {
    display: flex;
    border-bottom: 1px solid var(--border, #333);
    flex-shrink: 0;
}

.right-dock-tabs button {
    flex: 1;
    padding: 6px 0;
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    color: var(--text-3, #8c8c8c);
    font-size: 12px;
    cursor: pointer;
    transition: all 0.15s;
}

.right-dock-tabs button.active {
    color: var(--accent, #43d6ff);
    border-bottom-color: var(--accent, #43d6ff);
}

.right-dock-inner {
    flex: 1;
    overflow: hidden;
    padding-top: 0;
}

.dock-toggle-collapsed {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 5;
}

.workspace-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
}
.top-bar {
    min-height: 64px;
    height: auto;
    border-bottom: 1px solid #333;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    padding: 10px 24px;
    gap: 12px;
    background: #0a0a0a;
}

.top-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
}

.stock-display h1 {
    margin: 0;
    font-size: 18px;
    font-weight: 400;
    letter-spacing: 1px;
}
.stock-display .placeholder {
    color: #666;
}

.period-selector button:hover {
    color: #fff;
}
.period-selector button.active {
    background: #333;
    color: #fff;
}
.search-wrap input {
    background: #141414;
    border: 1px solid #333;
    padding: 6px 12px;
    color: #fff;
    font-family: inherit;
    font-size: 12px;
    width: 160px;
    outline: none;
}
.search-wrap input:focus {
    border-color: #666;
}

/* Chart */
.chart-wrapper {
    flex: 1;
    background: #141414;
    position: relative;
    border-bottom: 1px solid #333;
    min-height: 0;
    min-width: 0;
    overflow: hidden;
}
.chart-canvas {
    width: 100%;
    height: 100%;
}

.chart-error-fallback {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    color: var(--text-secondary, #8899aa);
    gap: 12px;
}
.chart-error-msg {
    font-size: 14px;
    opacity: 0.8;
}
.chart-retry-btn {
    padding: 6px 20px;
    background: rgba(67, 214, 255, 0.15);
    border: 1px solid rgba(67, 214, 255, 0.4);
    color: #43d6ff;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
    transition: background 0.2s;
}
.chart-retry-btn:hover {
    background: rgba(67, 214, 255, 0.25);
}

/* Right Dock (TradingView-like) */
.right-dock {
    width: 360px;
    min-width: 320px;
    max-width: 520px;
    flex-shrink: 0;
    border: 1px solid var(--border);
    background: var(--panel);
    box-shadow: var(--shadow-2);
    backdrop-filter: var(--blur);
    border-radius: var(--radius-md);
    overflow: hidden;
    display: flex;
    min-height: 0;
}

.right-dock-inner {
    flex: 1;
    min-height: 0;
    overflow: auto;
}

/* Context Panel */
.context-panel {
    flex: 1;
    display: flex;
    background: #000;
    flex-wrap: wrap;
    overflow: hidden;
}

/* Text Colors */
.text-up {
    color: #ff4d4f !important;
}
.text-down {
    color: #52c41a !important;
}

/* AI Analysis Button */
.ai-btn {
    background: #1f1f1f;
    border: 1px solid #333;
    color: #e0e0e0;
    padding: 0 16px;
    height: 32px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    cursor: pointer;
    transition: all 0.3s;
    margin-right: 12px;
}
.ai-btn:hover {
    background: #333;
    border-color: #1890ff;
    color: #1890ff;
    box-shadow: 0 0 10px rgba(24, 144, 255, 0.2);
}
.ai-btn:disabled,
.ai-btn.btn-loading {
    opacity: 0.5;
    cursor: not-allowed;
    pointer-events: none;
}

/* Chart Toolbar */
.chart-toolbar {
    height: 36px;
    background: rgba(10, 15, 20, 0.95);
    border-bottom: 1px solid rgba(0, 243, 255, 0.1);
    display: flex;
    align-items: center;
    padding: 0 16px;
    gap: 20px;
}
.chart-toolbar .group {
    display: flex;
    align-items: center;
    gap: 8px;
}
.chart-toolbar .label {
    font-size: 10px;
    color: #00f3ff;
    margin-right: 4px;
    text-transform: uppercase;
    opacity: 0.7;
}
.chart-toolbar button {
    background: transparent;
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: #888;
    font-size: 10px;
    padding: 4px 10px;
    cursor: pointer;
    border-radius: 0;
    transition: all 0.2s;
}
.chart-toolbar button:hover {
    color: #00f3ff;
    border-color: #00f3ff;
    box-shadow: 0 0 5px rgba(0, 243, 255, 0.3);
}
.chart-toolbar button.active {
    background: rgba(0, 243, 255, 0.1);
    color: #00f3ff;
    border-color: #00f3ff;
    box-shadow: inset 0 0 10px rgba(0, 243, 255, 0.1);
    font-weight: bold;
}

/* --- Mobile Responsiveness --- */
@media (max-width: 768px) {
    .top-bar {
        padding: 0 12px;
        height: auto;
        flex-wrap: wrap;
        padding-bottom: 8px;
    }
    .stock-display h1 {
        font-size: 18px;
        margin: 8px 0;
    }

    .controls {
        width: 100%;
        justify-content: space-between;
    }
    .period-selector button {
        padding: 4px 8px;
    }
    .search-wrap input {
        width: 100px;
    }

    .context-panel {
        flex-direction: column;
        height: auto;
    }
}

/* Market Status Badge */
.market-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border-radius: 0;
    font-size: 11px;
    font-family: "JetBrains Mono", "Fira Code", monospace;
    font-weight: 700;
    margin-right: 20px;
    background: rgba(0, 0, 0, 0.6);
    border: 1px solid #333;
    height: 32px;
    letter-spacing: 1px;
    box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.5);
}
.market-badge .dot {
    width: 8px;
    height: 8px;
    border-radius: 1px; /* Square dot */
    background: #444;
}
.market-badge.trading .dot {
    background: #00ff41; /* Matrix Green */
    box-shadow: 0 0 8px #00ff41;
    animation: blink 0.5s steps(2) infinite;
}
.market-badge.trading {
    border-color: #00ff41;
    color: #00ff41;
    background: rgba(0, 255, 65, 0.05);
    box-shadow: 0 0 5px rgba(0, 255, 65, 0.1);
}

.market-badge.pre .dot {
    background: #faad14;
    box-shadow: 0 0 8px #faad14;
}
.market-badge.pre {
    border-color: #faad14;
    color: #faad14;
    background: rgba(250, 173, 20, 0.05);
}

.market-badge.break .dot {
    background: #00f3ff;
}
.market-badge.break {
    border-color: #00f3ff;
    color: #00f3ff;
    background: rgba(0, 243, 255, 0.05);
}

.market-badge.closed .dot {
    background: #ff003c;
}
.market-badge.closed {
    border-color: #ff003c;
    color: #ff003c;
    opacity: 0.7;
}
</style>
