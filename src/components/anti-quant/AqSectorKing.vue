<template>
    <div class="aq-sector">
        <h3 class="aq-section-title">AI板块王</h3>
        <p class="aq-section-desc">按行业板块采样分析量化活动，识别量化资金集中板块</p>

        <button class="aq-btn aq-btn--primary" @click="startScan" :disabled="scanning">
            {{ scanning ? `扫描中 (${progress}/${industries.length})` : '开始板块扫描' }}
        </button>

        <div v-if="sectorResults.length > 0" class="aq-sector-list">
            <div v-for="(s, i) in sectorResults" :key="s.code" class="aq-sector-item" :class="{ 'aq-sector-item--top': i < 3 }">
                <div class="aq-sector-rank">#{{ i + 1 }}</div>
                <div class="aq-sector-info">
                    <span class="aq-sector-name">{{ s.name }}</span>
                    <span class="aq-sector-code">{{ s.code }}</span>
                </div>
                <div class="aq-sector-bar-wrap">
                    <div class="aq-sector-bar">
                        <div class="aq-sector-bar-fill" :style="{ width: Math.min(s.avgScore / maxScore * 100, 100) + '%' }"></div>
                    </div>
                </div>
                <div class="aq-sector-score">{{ s.avgScore.toFixed(1) }}分</div>
                <div class="aq-sector-count">{{ s.quantCount }}/{{ s.totalSampled }} 量化</div>
                <button class="aq-btn aq-btn--small" @click="expandSector(s)" v-if="!s.expanded">展开</button>
                <button class="aq-btn aq-btn--small" @click="s.expanded = false" v-else>收起</button>
            </div>

            <!-- 展开的板块详情 -->
            <div v-for="s in sectorResults.filter(x => x.expanded)" :key="'detail-' + s.code" class="aq-sector-detail">
                <h4>{{ s.name }} - 个股评分</h4>
                <div class="aq-sector-stocks">
                    <div v-for="stock in s.stocks" :key="stock.code" class="aq-sector-stock">
                        <span class="aq-stock-name">{{ stock.name }}</span>
                        <span class="aq-stock-code">{{ stock.code }}</span>
                        <span class="aq-stock-score" :class="stock.hasQuant ? 'score-danger' : 'score-safe'">{{ stock.score }}分</span>
                    </div>
                </div>
            </div>
        </div>

        <div v-if="!scanning && sectorResults.length === 0" class="aq-sector-empty">
            点击"开始板块扫描"分析各行业量化活动
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { fetchIndustryList, fetchIndustryStocks } from '@/services/stockApi'
import { analyzeQuant } from '@/services/antiQuantApi'

const scanning = ref(false)
const progress = ref(0)
const industries = ref([])
const sectorResults = ref([])

const maxScore = computed(() => {
    if (sectorResults.value.length === 0) return 100
    return Math.max(...sectorResults.value.map(s => s.avgScore), 1)
})

const startScan = async () => {
    scanning.value = true
    progress.value = 0
    sectorResults.value = []

    try {
        industries.value = await fetchIndustryList()
        const results = []

        for (const industry of industries.value.slice(0, 30)) {
            try {
                const { list } = await fetchIndustryStocks(industry.code, 1, 20)
                const stocks = list.map(s => {
                    const q = analyzeQuant({ turnover: 0, change: s.changePercent || 0, amplitude: 0, volume: s.vol || 0 })
                    return { ...s, score: q.score, hasQuant: q.hasQuant }
                })
                const avgScore = stocks.length > 0 ? stocks.reduce((sum, s) => sum + s.score, 0) / stocks.length : 0
                const quantCount = stocks.filter(s => s.hasQuant).length

                results.push({
                    code: industry.code,
                    name: industry.name,
                    avgScore,
                    quantCount,
                    totalSampled: stocks.length,
                    stocks,
                    expanded: false,
                })
            } catch { /* skip */ }
            progress.value++
            await new Promise(r => setTimeout(r, 100))
        }

        sectorResults.value = results.sort((a, b) => b.avgScore - a.avgScore)
    } finally {
        scanning.value = false
    }
}

const expandSector = (sector) => {
    sectorResults.value = sectorResults.value.map(s => ({ ...s, expanded: s.code === sector.code ? true : s.expanded }))
}
</script>

<style scoped>
.aq-sector {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0 0 4px; }
.aq-section-desc { font-size: 13px; color: rgba(255, 255, 255, 0.45); margin: 0 0 12px; }
.aq-btn { padding: 8px 24px; border: none; border-radius: 4px; font-size: 13px; cursor: pointer; font-weight: 600; }
.aq-btn--primary { background: #1890ff; color: #fff; margin-bottom: 12px; flex-shrink: 0; }
.aq-btn--primary:disabled { opacity: 0.5; }
.aq-btn--small { padding: 4px 12px; font-size: 12px; background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.75); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 4px; }
.aq-sector-list { display: flex; flex-direction: column; gap: 6px; flex: 1; min-height: 0; overflow-y: auto; }
.aq-sector-item { display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: rgba(0, 0, 0, 0.15); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 6px; }
.aq-sector-item--top { border-color: rgba(82, 196, 26, 0.3); background: rgba(82, 196, 26, 0.05); }
.aq-sector-rank { font-size: 14px; font-weight: 700; color: #52c41a; font-family: var(--font-mono); min-width: 32px; }
.aq-sector-info { display: flex; flex-direction: column; gap: 2px; min-width: 100px; }
.aq-sector-name { font-size: 13px; color: #fff; font-weight: 500; }
.aq-sector-code { font-size: 11px; color: rgba(255, 255, 255, 0.35); font-family: var(--font-mono); }
.aq-sector-bar-wrap { flex: 1; }
.aq-sector-bar { height: 8px; background: rgba(255, 255, 255, 0.08); border-radius: 4px; overflow: hidden; }
.aq-sector-bar-fill { height: 100%; background: linear-gradient(90deg, #52c41a, #95de64); border-radius: 4px; transition: width 0.3s; }
.aq-sector-score { font-size: 14px; font-weight: 600; color: #52c41a; font-family: var(--font-mono); min-width: 60px; text-align: right; }
.aq-sector-count { font-size: 11px; color: rgba(255, 255, 255, 0.45); min-width: 70px; text-align: right; }
.aq-sector-detail { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 16px; margin-top: 4px; }
.aq-sector-detail h4 { font-size: 13px; color: rgba(255, 255, 255, 0.65); margin: 0 0 12px; }
.aq-sector-stocks { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; }
.aq-sector-stock { display: flex; align-items: center; gap: 6px; padding: 6px 10px; background: rgba(0, 0, 0, 0.2); border-radius: 4px; font-size: 12px; }
.aq-stock-name { color: #fff; flex: 1; }
.aq-stock-code { color: rgba(255, 255, 255, 0.35); font-family: var(--font-mono); }
.aq-stock-score { font-family: var(--font-mono); font-weight: 600; }
.score-danger { color: #ff4d4f; }
.score-safe { color: #52c41a; }
.aq-sector-empty { text-align: center; padding: 24px 0; color: rgba(255, 255, 255, 0.3); font-size: 13px; }
</style>
