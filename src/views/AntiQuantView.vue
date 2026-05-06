<template>
    <div class="aq-page">
        <AqHeader @select-stock="onSelectStock" @analyze="onAnalyze" @go-home="activeNav = 'dashboard'" />
        <AqNavBar v-model="activeNav" />

        <div class="aq-main">
            <!-- 反量化子视图（带Tab切换） -->
            <template v-if="activeNav === 'anti-quant'">
                <div class="aq-title-tabs-row">
                    <div class="aq-title-left">
                        <span class="aq-icon">&#128269;</span>
                        <span class="aq-title-text">反量化分析</span>
                    </div>
                    <div class="aq-tabs">
                        <button
                            v-for="tab in TABS"
                            :key="tab.id"
                            class="aq-tab"
                            :class="{ 'aq-tab--active': activeTab === tab.id }"
                            @click="activeTab = tab.id"
                        >
                            <span class="aq-tab-icon">{{ tab.icon }}</span> {{ tab.label }}
                        </button>
                    </div>
                </div>

                <div class="aq-content-area">
                    <AqBasicTraining v-if="activeTab === 'basic'" />
                    <AqStrategyConfig v-if="activeTab === 'strategy'" />
                    <AqDeepAnalysis v-if="activeTab === 'deep'" />
                </div>
            </template>

            <!-- 其他导航子视图 -->
            <component v-else :is="navComponents[activeNav]"
                @navigate="onNavigate"
                @switch-tab="onSwitchTab"
            />
        </div>
    </div>
</template>

<script setup>
import { markRaw } from 'vue'
import { useAntiQuant } from '@/composables/useAntiQuant'
import AqHeader from '@/components/anti-quant/AqHeader.vue'
import AqNavBar from '@/components/anti-quant/AqNavBar.vue'
import AqBasicTraining from '@/components/anti-quant/AqBasicTraining.vue'
import AqStrategyConfig from '@/components/anti-quant/AqStrategyConfig.vue'
import AqDeepAnalysis from '@/components/anti-quant/AqDeepAnalysis.vue'
import AqDashboard from '@/components/anti-quant/AqDashboard.vue'
import AqWatchlist from '@/components/anti-quant/AqWatchlist.vue'
import AqAiAntiQuant from '@/components/anti-quant/AqAiAntiQuant.vue'
import AqAiFormula from '@/components/anti-quant/AqAiFormula.vue'
import AqAiModel from '@/components/anti-quant/AqAiModel.vue'
import AqSectorKing from '@/components/anti-quant/AqSectorKing.vue'
import AqIndustryScan from '@/components/anti-quant/AqIndustryScan.vue'
import AqPremarket from '@/components/anti-quant/AqPremarket.vue'
import AqTeam from '@/components/anti-quant/AqTeam.vue'
import AqClawAnalysis from '@/components/anti-quant/AqClawAnalysis.vue'

const { activeNav, activeTab } = useAntiQuant()

const TABS = [
    { id: 'basic', label: '基础训练', icon: '\ud83d\udcca' },
    { id: 'strategy', label: '反量化策略', icon: '\ud83d\udc8e' },
    { id: 'deep', label: '深度分析', icon: '\ud83d\udcc8' },
]

const navComponents = {
    'dashboard':     markRaw(AqDashboard),
    'ai-anti-quant': markRaw(AqAiAntiQuant),
    'ai-formula':    markRaw(AqAiFormula),
    'ai-model':      markRaw(AqAiModel),
    'ai-sector':     markRaw(AqSectorKing),
    'ai-industry':   markRaw(AqIndustryScan),
    'ai-premarket':  markRaw(AqPremarket),
    'ai-team':       markRaw(AqTeam),
    'claw-analysis': markRaw(AqClawAnalysis),
    'watchlist':     markRaw(AqWatchlist),
}

const onSelectStock = () => {
    activeNav.value = 'anti-quant'
    activeTab.value = 'deep'
}

const onAnalyze = (query) => {
    if (query) {
        activeNav.value = 'anti-quant'
        activeTab.value = 'deep'
    }
}

const onNavigate = (navId) => { activeNav.value = navId }
const onSwitchTab = (tabId) => { activeTab.value = tabId }
</script>

<style scoped>
.aq-page {
    background: #1a1f2e;
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}
.aq-main {
    flex: 1;
    min-height: 0;
    padding: 8px 32px;
    display: flex;
    flex-direction: column;
}
.aq-title-tabs-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    flex-shrink: 0;
}
.aq-title-left {
    display: flex;
    align-items: center;
    gap: 6px;
}
.aq-icon { font-size: 16px; }
.aq-title-text {
    font-size: 15px;
    font-weight: 600;
    color: #52c41a;
}
.aq-tabs {
    display: flex;
    gap: 8px;
}
.aq-tab {
    padding: 4px 14px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 4px;
    color: rgba(255, 255, 255, 0.65);
    font-size: 12px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 4px;
    transition: all 0.15s;
}
.aq-tab:hover { border-color: rgba(255, 255, 255, 0.25); }
.aq-tab--active {
    background: rgba(82, 196, 26, 0.15);
    border-color: #52c41a;
    color: #52c41a;
}
.aq-content-area {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
}
</style>
