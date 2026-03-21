<script setup>
import { ref } from 'vue'
import { useBacktest } from '@/composables/useBacktest'
import { searchStocks } from '@/services/stockApi'

const { config, isRunning, progress, results, hasResults, runBacktest } = useBacktest()

const searchInput = ref('')
const stockName = ref('')

const handleSearch = async () => {
    if (!searchInput.value) return
    const list = await searchStocks(searchInput.value)
    if (list.length > 0) {
        config.value = { ...config.value, code: list[0].code }
        stockName.value = list[0].name
    }
    searchInput.value = ''
}

const formatMoney = (v) => {
    if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿'
    if (v >= 1e4) return (v / 1e4).toFixed(1) + '万'
    return v.toFixed(2)
}
</script>

<template>
    <div class="backtest">
        <header class="bt-header">
            <h2 class="bt-title">策略回测</h2>
            <p class="bt-desc">基于历史K线验证量化策略表现</p>
        </header>

        <div class="bt-body">
            <!-- 配置面板 -->
            <aside class="bt-config">
                <h3 class="section-title">回测参数</h3>

                <div class="config-item">
                    <label>股票</label>
                    <div class="stock-search">
                        <input v-model="searchInput" @keyup.enter="handleSearch" placeholder="输入代码或名称" />
                        <button @click="handleSearch">搜索</button>
                    </div>
                    <div v-if="config.code" class="selected-stock">
                        <span class="code">{{ config.code }}</span>
                        <span class="name">{{ stockName }}</span>
                    </div>
                </div>

                <div class="config-item">
                    <label>K线周期</label>
                    <select v-model="config.period">
                        <option value="day">日K</option>
                        <option value="week">周K</option>
                    </select>
                </div>

                <div class="config-item">
                    <label>初始资金</label>
                    <input v-model.number="config.capital" type="number" min="10000" step="10000" />
                </div>

                <div class="config-item">
                    <label>单次仓位比例</label>
                    <div class="slider-row">
                        <input type="range" v-model.number="config.positionRatio" min="0.1" max="1" step="0.1" />
                        <span class="val">{{ (config.positionRatio * 100).toFixed(0) }}%</span>
                    </div>
                </div>

                <div class="config-item">
                    <label>止损 (%)</label>
                    <input v-model.number="config.stopLossPercent" type="number" min="1" max="50" />
                </div>

                <div class="config-item">
                    <label>止盈 (%)</label>
                    <input v-model.number="config.takeProfitPercent" type="number" min="1" max="100" />
                </div>

                <button class="run-btn" :disabled="!config.code || isRunning" @click="runBacktest">
                    {{ isRunning ? `回测中 ${progress}%` : '开始回测' }}
                </button>

                <div v-if="isRunning" class="progress-bar">
                    <div class="progress-fill" :style="{ width: progress + '%' }"></div>
                </div>
            </aside>

            <!-- 结果面板 -->
            <main class="bt-results">
                <div v-if="!hasResults" class="state-placeholder">
                    <span class="empty-icon">📈</span>
                    <span>选择股票并配置参数后开始回测</span>
                </div>

                <template v-else-if="results.error">
                    <div class="state-placeholder error">
                        <span class="empty-icon">⚠️</span>
                        <span>{{ results.error }}</span>
                    </div>
                </template>

                <template v-else>
                    <!-- 统计卡片 -->
                    <div class="stats-grid">
                        <div class="stat-card">
                            <div class="stat-label">总收益率</div>
                            <div class="stat-value" :class="results.totalReturn >= 0 ? 'text-up' : 'text-down'">
                                {{ results.totalReturn.toFixed(2) }}%
                            </div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">最终权益</div>
                            <div class="stat-value">{{ formatMoney(results.finalEquity) }}</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">胜率</div>
                            <div class="stat-value">{{ results.winRate.toFixed(1) }}%</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">总交易次数</div>
                            <div class="stat-value">{{ results.totalTrades }}</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">盈亏比</div>
                            <div class="stat-value">{{ results.profitFactor === Infinity ? '∞' : results.profitFactor.toFixed(2) }}</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">最大回撤</div>
                            <div class="stat-value text-down">{{ results.maxDrawdown.toFixed(2) }}%</div>
                        </div>
                    </div>

                    <div class="period-info">{{ results.startDate }} — {{ results.endDate }}</div>

                    <!-- 交易明细 -->
                    <h3 class="section-title">交易记录 ({{ results.trades.length }})</h3>
                    <div class="trades-wrap">
                        <table class="trades-table">
                            <thead>
                                <tr>
                                    <th>日期</th>
                                    <th>方向</th>
                                    <th class="num">价格</th>
                                    <th class="num">数量</th>
                                    <th class="num">盈亏</th>
                                    <th>原因</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="(t, idx) in results.trades" :key="idx">
                                    <td>{{ t.date }}</td>
                                    <td :class="t.type === 'BUY' ? 'text-up' : 'text-down'">{{ t.type === 'BUY' ? '买入' : '卖出' }}</td>
                                    <td class="num">{{ t.price.toFixed(2) }}</td>
                                    <td class="num">{{ t.amount }}</td>
                                    <td class="num" :class="t.profit > 0 ? 'text-up' : t.profit < 0 ? 'text-down' : ''">
                                        {{ t.profit != null ? t.profit.toFixed(2) : '—' }}
                                    </td>
                                    <td class="reason">{{ t.reason }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </template>
            </main>
        </div>
    </div>
</template>

<style scoped>
.backtest {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 24px;
    gap: 16px;
    overflow: hidden;
    color: var(--text-2);
    font-family: var(--font-ui);
}

.bt-header { padding-bottom: 12px; border-bottom: 1px solid var(--border); flex-shrink: 0; }
.bt-title { margin: 0 0 4px; font-size: 20px; font-weight: 600; color: var(--text-1); }
.bt-desc { margin: 0; font-size: 12px; color: var(--text-3); }

.bt-body { flex: 1; display: flex; gap: 16px; min-height: 0; overflow: hidden; }

/* 配置面板 */
.bt-config {
    width: 280px; flex-shrink: 0;
    background: var(--panel); border: 1px solid var(--border);
    border-radius: var(--radius-md); padding: 16px;
    display: flex; flex-direction: column; gap: 14px; overflow-y: auto;
}
.section-title { margin: 0; font-size: 13px; color: var(--text-1); letter-spacing: 0.5px; }
.config-item { display: flex; flex-direction: column; gap: 5px; }
.config-item label { font-size: 11px; color: var(--text-3); text-transform: uppercase; }
.config-item input, .config-item select {
    background: rgba(0,0,0,0.4); border: 1px solid var(--border);
    color: var(--text-1); padding: 6px 10px; font-size: 12px; font-family: inherit;
    outline: none; border-radius: 4px;
}
.config-item input:focus, .config-item select:focus { border-color: var(--accent); }

.stock-search { display: flex; gap: 6px; }
.stock-search input { flex: 1; }
.stock-search button {
    padding: 6px 12px; background: rgba(67,214,255,0.1); border: 1px solid var(--accent);
    color: var(--accent); font-size: 11px; cursor: pointer; border-radius: 4px;
}
.selected-stock { display: flex; gap: 8px; font-size: 12px; padding: 4px 0; }
.selected-stock .code { color: var(--accent); font-family: var(--font-mono); font-weight: 600; }
.selected-stock .name { color: var(--text-2); }

.slider-row { display: flex; align-items: center; gap: 8px; }
.slider-row input[type=range] { flex: 1; accent-color: var(--accent); }
.slider-row .val { font-size: 12px; color: var(--accent); min-width: 36px; text-align: right; }

.run-btn {
    padding: 10px; background: rgba(67,214,255,0.12); border: 1px solid var(--accent);
    color: var(--accent); font-size: 13px; font-family: inherit; cursor: pointer;
    border-radius: 4px; transition: all 0.15s; letter-spacing: 0.5px;
}
.run-btn:hover:not(:disabled) { background: rgba(67,214,255,0.22); }
.run-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.progress-bar { height: 4px; background: rgba(255,255,255,0.1); border-radius: 2px; overflow: hidden; }
.progress-fill { height: 100%; background: var(--accent); transition: width 0.3s; }

/* 结果面板 */
.bt-results {
    flex: 1; min-width: 0; min-height: 0;
    background: var(--panel); border: 1px solid var(--border);
    border-radius: var(--radius-md); padding: 16px;
    display: flex; flex-direction: column; gap: 14px; overflow-y: auto;
}
.state-placeholder {
    flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 12px; color: var(--text-3); font-size: 13px;
}
.state-placeholder.error { color: #ff4d4f; }
.empty-icon { font-size: 32px; opacity: 0.5; }

/* 统计卡片 */
.stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.stat-card {
    background: rgba(0,0,0,0.3); border: 1px solid var(--border); border-radius: 6px;
    padding: 12px; text-align: center;
}
.stat-label { font-size: 11px; color: var(--text-3); margin-bottom: 4px; text-transform: uppercase; }
.stat-value { font-size: 18px; font-weight: 600; color: var(--text-1); font-family: var(--font-mono); }
.text-up { color: #ff4d4f !important; }
.text-down { color: #52c41a !important; }

.period-info { font-size: 11px; color: var(--text-3); text-align: center; }

/* 交易明细 */
.trades-wrap { flex: 1; overflow: auto; min-height: 0; }
.trades-table { width: 100%; border-collapse: collapse; font-size: 12px; white-space: nowrap; }
.trades-table th {
    padding: 8px 10px; text-align: left; font-size: 11px; color: var(--text-3);
    border-bottom: 1px solid var(--border); background: rgba(0,0,0,0.2);
    position: sticky; top: 0; z-index: 1;
}
.trades-table th.num, .trades-table td.num { text-align: right; }
.trades-table td { padding: 7px 10px; border-bottom: 1px solid rgba(255,255,255,0.04); }
.trades-table td.reason { font-size: 11px; color: var(--text-3); }
</style>
