<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useMarketData } from '@/composables/useMarketData'
import { useScreener } from '@/composables/useScreener'

const router = useRouter()
const { switchStock } = useMarketData()
const {
    filters, currentPage, totalCount, totalPages,
    filteredResults, loading, searched,
    industries, loadIndustries,
    search, changePage, changeSort, resetFilters,
} = useScreener()

const goToTerminal = (code) => {
    switchStock(code)
    router.push({ name: 'terminal' })
}

const formatVol = (v) => {
    if (!v) return '—'
    if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿'
    if (v >= 1e4) return (v / 1e4).toFixed(1) + '万'
    return String(v)
}

const formatCap = (v) => {
    if (!v) return '—'
    if (v >= 1e12) return (v / 1e12).toFixed(2) + '万亿'
    if (v >= 1e8) return (v / 1e8).toFixed(1) + '亿'
    return String(v)
}

onMounted(() => {
    loadIndustries()
})
</script>

<template>
    <div class="screener">
        <header class="screener-header">
            <h2 class="screener-title">量化选股</h2>
            <p class="screener-desc">多因子筛选 · 行业板块 · 一键跳转终端分析</p>
        </header>

        <!-- 筛选面板 -->
        <section class="filter-panel">
            <div class="filter-row">
                <div class="filter-item">
                    <label>市场</label>
                    <select v-model="filters.market">
                        <option value="">全部</option>
                        <option value="SH">沪市</option>
                        <option value="SZ">深市</option>
                    </select>
                </div>
                <div class="filter-item">
                    <label>行业板块</label>
                    <select v-model="filters.industry">
                        <option value="">全部行业</option>
                        <option v-for="ind in industries" :key="ind.code" :value="ind.code">{{ ind.name }}</option>
                    </select>
                </div>
                <div class="filter-item">
                    <label>PE 区间</label>
                    <div class="range-inputs">
                        <input v-model="filters.minPe" placeholder="最小" type="number" min="0" />
                        <span class="range-sep">—</span>
                        <input v-model="filters.maxPe" placeholder="最大" type="number" min="0" />
                    </div>
                </div>
                <div class="filter-actions">
                    <button class="search-btn" :disabled="loading" @click="search(1)">
                        {{ loading ? '筛选中...' : '开始筛选' }}
                    </button>
                    <button class="reset-btn" @click="resetFilters">重置</button>
                </div>
            </div>
        </section>

        <!-- 结果区域 -->
        <section class="results-section">
            <!-- 空状态 -->
            <div v-if="loading" class="state-placeholder">
                <div class="spinner"></div>
                <span>正在筛选...</span>
            </div>
            <div v-else-if="searched && filteredResults.length === 0" class="state-placeholder">
                <span class="empty-icon">🔍</span>
                <span>未找到符合条件的股票</span>
            </div>
            <div v-else-if="!searched" class="state-placeholder">
                <span class="empty-icon">📊</span>
                <span>设置筛选条件，开始量化选股</span>
            </div>

            <!-- 结果表格 -->
            <template v-else>
                <div class="table-wrap">
                    <table class="results-table">
                        <thead>
                            <tr>
                                <th class="sortable" @click="changeSort('code')">
                                    代码 <span v-if="filters.sortField === 'code'" class="sort-arrow">{{ filters.sortOrder === 'asc' ? '↑' : '↓' }}</span>
                                </th>
                                <th>名称</th>
                                <th class="num">现价</th>
                                <th class="num sortable" @click="changeSort('changePercent')">
                                    涨跌幅 <span v-if="filters.sortField === 'changePercent'" class="sort-arrow">{{ filters.sortOrder === 'asc' ? '↑' : '↓' }}</span>
                                </th>
                                <th class="num sortable" @click="changeSort('vol')">
                                    成交量 <span v-if="filters.sortField === 'vol'" class="sort-arrow">{{ filters.sortOrder === 'asc' ? '↑' : '↓' }}</span>
                                </th>
                                <th class="num sortable" @click="changeSort('pe')">
                                    PE <span v-if="filters.sortField === 'pe'" class="sort-arrow">{{ filters.sortOrder === 'asc' ? '↑' : '↓' }}</span>
                                </th>
                                <th class="num">PB</th>
                                <th class="num sortable" @click="changeSort('marketCap')">
                                    总市值 <span v-if="filters.sortField === 'marketCap'" class="sort-arrow">{{ filters.sortOrder === 'asc' ? '↑' : '↓' }}</span>
                                </th>
                                <th>操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="stock in filteredResults" :key="stock.code">
                                <td class="code">{{ stock.code }}</td>
                                <td>{{ stock.name }}</td>
                                <td class="num">{{ stock.price ? stock.price.toFixed(2) : '—' }}</td>
                                <td class="num" :class="stock.changePercent > 0 ? 'text-up' : stock.changePercent < 0 ? 'text-down' : ''">
                                    {{ stock.changePercent != null ? stock.changePercent.toFixed(2) + '%' : '—' }}
                                </td>
                                <td class="num">{{ formatVol(stock.vol) }}</td>
                                <td class="num">{{ stock.pe ? stock.pe.toFixed(1) : '—' }}</td>
                                <td class="num">{{ stock.pb ? stock.pb.toFixed(2) : '—' }}</td>
                                <td class="num">{{ formatCap(stock.marketCap) }}</td>
                                <td>
                                    <button class="goto-btn" @click="goToTerminal(stock.code)">分析 →</button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- 分页 -->
                <div class="pagination" v-if="totalPages > 1">
                    <button :disabled="currentPage <= 1" @click="changePage(currentPage - 1)">‹</button>
                    <span class="page-info">{{ currentPage }} / {{ totalPages }}</span>
                    <span class="total-info">共 {{ totalCount }} 条</span>
                    <button :disabled="currentPage >= totalPages" @click="changePage(currentPage + 1)">›</button>
                </div>
            </template>
        </section>
    </div>
</template>

<style scoped>
::-webkit-scrollbar { display: none; }
* { -ms-overflow-style: none; scrollbar-width: none; }

.screener {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 24px;
    gap: 16px;
    overflow: hidden;
    color: var(--text-2);
    font-family: var(--font-ui);
}

.screener-header { padding-bottom: 12px; border-bottom: 1px solid var(--border); }
.screener-title { margin: 0 0 4px; font-size: 20px; font-weight: 600; color: var(--text-1); letter-spacing: 1px; }
.screener-desc { margin: 0; font-size: 12px; color: var(--text-3); }

/* 筛选面板 */
.filter-panel {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    padding: 14px 20px;
    flex-shrink: 0;
}
.filter-row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 14px; }
.filter-item { display: flex; flex-direction: column; gap: 5px; }
.filter-item label { font-size: 11px; color: var(--text-3); text-transform: uppercase; letter-spacing: 0.5px; }
.filter-item input,
.filter-item select {
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid var(--border);
    color: var(--text-1);
    padding: 6px 10px;
    font-size: 12px;
    font-family: inherit;
    outline: none;
    border-radius: 4px;
    min-width: 90px;
}
.filter-item input:focus,
.filter-item select:focus { border-color: var(--accent); }
.range-inputs { display: flex; align-items: center; gap: 4px; }
.range-inputs input { width: 70px; }
.range-sep { color: var(--text-3); font-size: 11px; }

.filter-actions { display: flex; gap: 8px; align-self: flex-end; }
.search-btn {
    padding: 7px 20px;
    background: rgba(67, 214, 255, 0.12);
    border: 1px solid var(--accent);
    color: var(--accent);
    font-size: 12px; font-family: inherit; cursor: pointer;
    border-radius: 4px; transition: all 0.15s;
}
.search-btn:hover:not(:disabled) { background: rgba(67, 214, 255, 0.22); }
.search-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.reset-btn {
    padding: 7px 14px;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--text-3);
    font-size: 12px; font-family: inherit; cursor: pointer;
    border-radius: 4px; transition: all 0.15s;
}
.reset-btn:hover { border-color: var(--text-2); color: var(--text-2); }

/* 结果区域 */
.results-section {
    flex: 1;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-height: 0;
}

.state-placeholder {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    color: var(--text-3);
    font-size: 13px;
}
.empty-icon { font-size: 32px; opacity: 0.5; }
.spinner {
    width: 24px; height: 24px;
    border: 2px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.table-wrap { flex: 1; overflow: auto; min-height: 0; }

.results-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
    white-space: nowrap;
}
.results-table th {
    padding: 10px 12px;
    text-align: left;
    font-size: 11px;
    color: var(--text-3);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    border-bottom: 1px solid var(--border);
    background: rgba(0, 0, 0, 0.2);
    position: sticky;
    top: 0;
    z-index: 1;
    user-select: none;
}
.results-table th.sortable { cursor: pointer; }
.results-table th.sortable:hover { color: var(--accent); }
.sort-arrow { color: var(--accent); font-size: 10px; margin-left: 2px; }
.results-table th.num,
.results-table td.num { text-align: right; }
.results-table td {
    padding: 8px 12px;
    border-bottom: 1px solid rgba(255,255,255,0.04);
    color: var(--text-2);
}
.results-table tr:hover td { background: rgba(67, 214, 255, 0.04); }
.results-table td.code { color: var(--accent); font-family: var(--font-mono); font-weight: 600; }
.text-up { color: #ff4d4f !important; }
.text-down { color: #52c41a !important; }

.goto-btn {
    padding: 3px 10px;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--text-3);
    font-size: 11px; cursor: pointer;
    border-radius: 3px; transition: all 0.15s;
}
.goto-btn:hover { border-color: var(--accent); color: var(--accent); }

/* 分页 */
.pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 10px;
    border-top: 1px solid var(--border);
    flex-shrink: 0;
}
.pagination button {
    width: 28px; height: 28px;
    background: rgba(0,0,0,0.3);
    border: 1px solid var(--border);
    color: var(--text-2);
    font-size: 14px; cursor: pointer;
    border-radius: 4px; transition: all 0.15s;
    display: flex; align-items: center; justify-content: center;
}
.pagination button:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
.pagination button:disabled { opacity: 0.3; cursor: not-allowed; }
.page-info { font-size: 12px; color: var(--text-2); font-family: var(--font-mono); }
.total-info { font-size: 11px; color: var(--text-3); }
</style>
