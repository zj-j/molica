<template>
    <div class="aq-industry">
        <h3 class="aq-section-title">AI行业扫描</h3>
        <p class="aq-section-desc">选择行业板块，全面扫描量化特征分布</p>

        <div class="aq-industry-controls">
            <select v-model="selectedIndustry" class="aq-industry-select" @change="scanIndustry">
                <option value="">选择行业板块</option>
                <option v-for="ind in industries" :key="ind.code" :value="ind.code">{{ ind.name }}</option>
            </select>
            <select v-model="compareIndustry" class="aq-industry-select" @change="scanCompare">
                <option value="">对比行业（可选）</option>
                <option v-for="ind in industries" :key="'c-' + ind.code" :value="ind.code">{{ ind.name }}</option>
            </select>
            <button class="aq-btn aq-btn--small" @click="loadIndustries" :disabled="loadingIndustries">
                {{ loadingIndustries ? '加载中...' : '刷新列表' }}
            </button>
        </div>

        <!-- 扫描结果 -->
        <div v-if="scanResult" class="aq-industry-result">
            <div class="aq-industry-stats">
                <div class="aq-stat-card">
                    <span class="aq-stat-num">{{ scanResult.total }}</span>
                    <span class="aq-stat-label">总股票数</span>
                </div>
                <div class="aq-stat-card">
                    <span class="aq-stat-num aq-stat-num--red">{{ scanResult.quantCount }}</span>
                    <span class="aq-stat-label">量化特征</span>
                </div>
                <div class="aq-stat-card">
                    <span class="aq-stat-num">{{ scanResult.quantPercent }}%</span>
                    <span class="aq-stat-label">占比</span>
                </div>
                <div class="aq-stat-card">
                    <span class="aq-stat-num">{{ scanResult.avgScore.toFixed(1) }}</span>
                    <span class="aq-stat-label">平均分</span>
                </div>
            </div>

            <!-- 表格 -->
            <div class="aq-table-wrap">
                <table class="aq-table">
                    <thead>
                        <tr>
                            <th>代码</th><th>名称</th><th>现价</th><th>涨跌幅</th><th>量化分</th><th>状态</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="s in scanResult.stocks" :key="s.code">
                            <td class="td-code">{{ s.code }}</td>
                            <td>{{ s.name }}</td>
                            <td class="td-mono">{{ s.price?.toFixed(2) || '-' }}</td>
                            <td :class="s.changePercent >= 0 ? 'text-red' : 'text-green'">{{ s.changePercent?.toFixed(2) }}%</td>
                            <td class="td-mono">{{ s.score }}</td>
                            <td><span class="status-badge" :class="s.hasQuant ? 'status-auto' : 'status-manual'">{{ s.hasQuant ? '量化' : '正常' }}</span></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- 对比结果 -->
        <div v-if="compareResult" class="aq-industry-compare">
            <h4>行业对比</h4>
            <div class="aq-compare-grid">
                <div class="aq-compare-col">
                    <span class="aq-compare-name">{{ scanResult?.industryName }}</span>
                    <span class="aq-compare-val">平均{{ scanResult?.avgScore.toFixed(1) }}分 | {{ scanResult?.quantPercent }}%量化</span>
                </div>
                <div class="aq-compare-vs">VS</div>
                <div class="aq-compare-col">
                    <span class="aq-compare-name">{{ compareResult.industryName }}</span>
                    <span class="aq-compare-val">平均{{ compareResult.avgScore.toFixed(1) }}分 | {{ compareResult.quantPercent }}%量化</span>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { fetchIndustryList, fetchIndustryStocks } from '@/services/stockApi'
import { analyzeQuant } from '@/services/antiQuantApi'

const industries = ref([])
const loadingIndustries = ref(false)
const selectedIndustry = ref('')
const compareIndustry = ref('')
const scanResult = ref(null)
const compareResult = ref(null)

const loadIndustries = async () => {
    loadingIndustries.value = true
    try { industries.value = await fetchIndustryList() } finally { loadingIndustries.value = false }
}

onMounted(loadIndustries)

const analyzeIndustry = async (code) => {
    const industry = industries.value.find(i => i.code === code)
    if (!industry) return null
    const { list } = await fetchIndustryStocks(code, 1, 50)
    const stocks = list.map(s => {
        const q = analyzeQuant({ turnover: 0, change: s.changePercent || 0, amplitude: 0, volume: s.vol || 0 })
        return { ...s, score: q.score, hasQuant: q.hasQuant }
    })
    const quantCount = stocks.filter(s => s.hasQuant).length
    return {
        industryName: industry.name,
        total: stocks.length,
        quantCount,
        quantPercent: stocks.length > 0 ? ((quantCount / stocks.length) * 100).toFixed(0) : '0',
        avgScore: stocks.length > 0 ? stocks.reduce((sum, s) => sum + s.score, 0) / stocks.length : 0,
        stocks: stocks.sort((a, b) => b.score - a.score),
    }
}

const scanIndustry = async () => {
    if (!selectedIndustry.value) return
    scanResult.value = await analyzeIndustry(selectedIndustry.value)
}

const scanCompare = async () => {
    if (!compareIndustry.value) return
    compareResult.value = await analyzeIndustry(compareIndustry.value)
}
</script>

<style scoped>
.aq-industry {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0 0 4px; }
.aq-section-desc { font-size: 13px; color: rgba(255, 255, 255, 0.45); margin: 0 0 12px; }
.aq-industry-controls { display: flex; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; flex-shrink: 0; }
.aq-industry-select { padding: 8px 12px; background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 4px; color: #fff; font-size: 13px; min-width: 200px; }
.aq-btn--small { padding: 8px 16px; font-size: 12px; background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.75); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 4px; cursor: pointer; }
.aq-industry-stats { display: flex; gap: 12px; margin-bottom: 12px; flex-shrink: 0; }
.aq-stat-card { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 16px 20px; display: flex; flex-direction: column; gap: 4px; min-width: 100px; text-align: center; }
.aq-stat-num { font-size: 24px; font-weight: 700; color: #fff; font-family: var(--font-mono); }
.aq-stat-num--red { color: #ff4d4f; }
.aq-stat-label { font-size: 11px; color: rgba(255, 255, 255, 0.45); }
.aq-table-wrap { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; overflow-y: auto; flex: 1; min-height: 0; }
.aq-table { width: 100%; border-collapse: collapse; }
.aq-table thead { background: rgba(0, 0, 0, 0.4); position: sticky; top: 0; }
.aq-table th { padding: 10px 14px; text-align: left; font-size: 12px; font-weight: 600; color: rgba(255, 255, 255, 0.65); border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
.aq-table td { padding: 10px 14px; font-size: 13px; color: #fff; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }
.aq-table tbody tr:hover { background: rgba(82, 196, 26, 0.05); }
.td-code { font-family: var(--font-mono); color: rgba(255, 255, 255, 0.65); }
.td-mono { font-family: var(--font-mono); }
.text-red { color: #ff4d4f; }
.text-green { color: #52c41a; }
.status-badge { padding: 3px 8px; border-radius: 3px; font-size: 11px; font-weight: 600; }
.status-auto { background: rgba(255, 77, 79, 0.15); color: #ff4d4f; }
.status-manual { background: rgba(82, 196, 26, 0.15); color: #52c41a; }
.aq-industry-compare { margin-top: 24px; }
.aq-industry-compare h4 { font-size: 13px; color: rgba(255, 255, 255, 0.65); margin: 0 0 12px; }
.aq-compare-grid { display: flex; align-items: center; gap: 16px; }
.aq-compare-col { flex: 1; background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 16px; text-align: center; }
.aq-compare-name { display: block; font-size: 14px; color: #fff; font-weight: 600; margin-bottom: 4px; }
.aq-compare-val { font-size: 12px; color: rgba(255, 255, 255, 0.55); }
.aq-compare-vs { font-size: 16px; font-weight: 700; color: rgba(255, 255, 255, 0.25); }
</style>
