<template>
    <div class="aq-details-page">
        <AqHeader @select-stock="onSelectStock" @go-home="goBack" />
        <AqNavBar v-model="activeNav" />

        <div class="aq-main">
            <div class="aq-filter-row">
                <button class="aq-back-btn" @click="goBack">&larr; 返回</button>
                <span class="aq-title-text">{{ isQualified ? '符合量化公式' : '无明显量化特征' }}</span>
                <span class="aq-filter-count">共 {{ allStocks.length }} 只</span>
                <div class="aq-sub-tabs">
                    <button class="aq-sub-tab" :class="{ 'aq-sub-tab--active': viewMode === 'all' }" @click="viewMode = 'all'">全部</button>
                    <button class="aq-sub-tab" :class="{ 'aq-sub-tab--active': viewMode === 'auto' }" @click="viewMode = 'auto'">自动化</button>
                    <button class="aq-sub-tab" :class="{ 'aq-sub-tab--active': viewMode === 'manual' }" @click="viewMode = 'manual'">手动化</button>
                </div>
            </div>

            <div class="aq-table-wrap">
                <table class="aq-table">
                    <thead>
                        <tr>
                            <th>代码</th><th>名称</th><th>监测分</th><th>涨跌幅</th>
                            <th>换手率</th><th>量化评分</th><th>量化理由</th><th>状态</th><th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="stock in filteredStocks" :key="stock.code">
                            <td class="td-code">{{ stock.code }}</td>
                            <td class="td-name">{{ stock.name }}</td>
                            <td class="td-score">{{ stock.monitorScore }}</td>
                            <td :class="['td-change', stock.change >= 0 ? 'text-red' : 'text-green']">
                                {{ stock.change >= 0 ? '+' : '' }}{{ stock.change?.toFixed(2) }}%
                            </td>
                            <td class="td-turnover">{{ stock.turnover?.toFixed(2) }}%</td>
                            <td class="td-quant">{{ stock.quantScore }}</td>
                            <td class="td-reason">{{ stock.reason }}</td>
                            <td>
                                <span class="status-badge" :class="'status-' + stock.status">{{ stock.statusText }}</span>
                            </td>
                            <td>
                                <button class="action-btn" @click="handleAddWatchlist(stock)">
                                    {{ addedCodes.has(stock.code) ? '已添加' : '加入自选' }}
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
                <div v-if="filteredStocks.length === 0" class="aq-table-empty">暂无数据，请先运行扫描</div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAntiQuant } from '@/composables/useAntiQuant'
import AqHeader from '@/components/anti-quant/AqHeader.vue'
import AqNavBar from '@/components/anti-quant/AqNavBar.vue'

const router = useRouter()
const route = useRoute()
const { scanResults, activeNav, addToWatchlist } = useAntiQuant()

const viewMode = ref('auto')
const addedCodes = ref(new Set())

const isQualified = computed(() => route.name === 'anti-quant-qualified')
const allStocks = computed(() => isQualified.value ? (scanResults.value.qualified || []) : (scanResults.value.unqualified || []))
const filteredStocks = computed(() => {
    if (viewMode.value === 'all') return allStocks.value
    return allStocks.value.filter(s => s.status === viewMode.value)
})

const goBack = () => router.push({ name: 'anti-quant' })
const onSelectStock = () => router.push({ name: 'anti-quant' })
const handleAddWatchlist = async (stock) => {
    const added = await addToWatchlist(stock)
    if (added) addedCodes.value = new Set([...addedCodes.value, stock.code])
}
</script>

<style scoped>
.aq-details-page { background: #1a1f2e; height: 100%; display: flex; flex-direction: column; overflow: hidden; }
.aq-main { flex: 1; min-height: 0; padding: 8px 32px; display: flex; flex-direction: column; }
.aq-filter-row { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; flex-shrink: 0; }
.aq-back-btn { padding: 4px 12px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 4px; color: rgba(255, 255, 255, 0.65); font-size: 12px; cursor: pointer; }
.aq-back-btn:hover { border-color: #52c41a; color: #52c41a; }
.aq-title-text { font-size: 15px; font-weight: 600; color: #52c41a; }
.aq-filter-count { font-size: 12px; color: rgba(255, 255, 255, 0.45); }
.aq-sub-tabs { display: flex; gap: 6px; margin-left: auto; }
.aq-sub-tab { padding: 4px 14px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 4px; color: rgba(255, 255, 255, 0.65); font-size: 12px; cursor: pointer; }
.aq-sub-tab--active { background: #52c41a; border-color: #52c41a; color: #000; font-weight: 600; }
.aq-table-wrap { flex: 1; min-height: 0; background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; overflow-y: auto; }
.aq-table { width: 100%; border-collapse: collapse; }
.aq-table thead { background: rgba(0, 0, 0, 0.4); position: sticky; top: 0; z-index: 1; }
.aq-table th { padding: 8px 12px; text-align: left; font-size: 11px; font-weight: 600; color: rgba(255, 255, 255, 0.65); border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
.aq-table td { padding: 8px 12px; font-size: 12px; color: #fff; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }
.aq-table tbody tr:hover { background: rgba(82, 196, 26, 0.05); }
.td-code { font-family: var(--font-mono); color: rgba(255, 255, 255, 0.65); }
.td-name { font-weight: 500; }
.td-score { font-family: var(--font-mono); color: #52c41a; }
.text-red { color: #ff4d4f; }
.text-green { color: #52c41a; }
.td-turnover, .td-quant { font-family: var(--font-mono); }
.td-reason { max-width: 300px; font-size: 11px; color: rgba(255, 255, 255, 0.65); line-height: 1.4; }
.status-badge { display: inline-block; padding: 2px 8px; border-radius: 3px; font-size: 10px; font-weight: 600; }
.status-auto { background: rgba(255, 77, 79, 0.15); color: #ff4d4f; }
.status-manual { background: rgba(82, 196, 26, 0.15); color: #52c41a; }
.action-btn { padding: 3px 10px; background: rgba(82, 196, 26, 0.1); border: 1px solid rgba(82, 196, 26, 0.3); border-radius: 3px; color: #52c41a; font-size: 11px; cursor: pointer; }
.action-btn:hover { background: rgba(82, 196, 26, 0.2); }
.aq-table-empty { text-align: center; padding: 24px; color: rgba(255, 255, 255, 0.35); font-size: 12px; }
</style>
