<template>
    <div class="aq-watchlist">
        <div class="aq-wl-header">
            <h3 class="aq-section-title">自选股管理</h3>
            <div class="aq-wl-actions">
                <button class="aq-btn aq-btn--small" @click="exportCSV" :disabled="watchlist.length === 0">导出CSV</button>
            </div>
        </div>

        <div v-if="watchlist.length === 0" class="aq-wl-empty">
            <p>暂无自选股</p>
            <p class="aq-wl-empty-sub">在扫描结果中点击"加入自选"添加股票</p>
        </div>

        <div v-else class="aq-table-wrap">
            <table class="aq-table">
                <thead>
                    <tr>
                        <th>代码</th>
                        <th>名称</th>
                        <th>现价</th>
                        <th>涨跌幅</th>
                        <th>量化评分</th>
                        <th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="stock in enrichedList" :key="stock.code">
                        <td class="td-code">{{ stock.code }}</td>
                        <td class="td-name">{{ stock.name }}</td>
                        <td class="td-price">{{ stock.price?.toFixed(2) || '-' }}</td>
                        <td :class="['td-change', stock.changePercent >= 0 ? 'text-red' : 'text-green']">
                            {{ stock.changePercent != null ? (stock.changePercent >= 0 ? '+' : '') + stock.changePercent.toFixed(2) + '%' : '-' }}
                        </td>
                        <td class="td-score">{{ stock.quantLabel || '-' }}</td>
                        <td>
                            <button class="action-btn action-btn--danger" @click="removeFromWatchlist(stock.code)">移除</button>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'
import { useMarketData } from '@/composables/useMarketData'
import { analyzeQuant } from '@/services/antiQuantApi'

const { watchlist, removeStock } = useMarketData()

const enrichedList = computed(() => {
    return watchlist.value.map(s => {
        const changePercent = s.preClose && s.preClose > 0
            ? ((s.price - s.preClose) / s.preClose) * 100
            : null
        const quant = analyzeQuant({ turnover: 0, change: changePercent || 0, amplitude: 0, volume: 0 })
        return { ...s, changePercent, quantLabel: quant.hasQuant ? `${quant.score}分` : '无' }
    })
})

const removeFromWatchlist = (code) => removeStock(code, 'watchlist')

const exportCSV = () => {
    const header = '代码,名称,现价,涨跌幅\n'
    const rows = enrichedList.value.map(s =>
        `${s.code},${s.name},${s.price || ''},${s.changePercent != null ? s.changePercent.toFixed(2) + '%' : ''}`
    ).join('\n')
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `watchlist_${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
}
</script>

<style scoped>
.aq-watchlist {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-wl-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    flex-shrink: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0; }
.aq-btn--small {
    padding: 6px 16px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    color: rgba(255, 255, 255, 0.75);
    font-size: 12px;
    cursor: pointer;
}
.aq-btn--small:hover { background: rgba(255, 255, 255, 0.12); }
.aq-btn--small:disabled { opacity: 0.4; cursor: not-allowed; }
.aq-wl-empty { text-align: center; padding: 24px 0; color: rgba(255, 255, 255, 0.35); }
.aq-wl-empty-sub { font-size: 12px; margin-top: 8px; }
.aq-table-wrap {
    background: rgba(0, 0, 0, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    overflow: auto;
    max-height: none;
    flex: 1;
    min-height: 0;
}
.aq-table { width: 100%; border-collapse: collapse; }
.aq-table thead { background: rgba(0, 0, 0, 0.4); position: sticky; top: 0; }
.aq-table th { padding: 12px 16px; text-align: left; font-size: 12px; font-weight: 600; color: rgba(255, 255, 255, 0.65); border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
.aq-table td { padding: 12px 16px; font-size: 13px; color: #fff; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }
.aq-table tbody tr:hover { background: rgba(82, 196, 26, 0.05); }
.td-code { font-family: var(--font-mono); color: rgba(255, 255, 255, 0.65); }
.td-name { font-weight: 500; }
.td-price { font-family: var(--font-mono); }
.td-score { font-family: var(--font-mono); color: #52c41a; }
.text-red { color: #ff4d4f; }
.text-green { color: #52c41a; }
.action-btn {
    padding: 4px 12px;
    border-radius: 4px;
    font-size: 12px;
    cursor: pointer;
    border: 1px solid;
}
.action-btn--danger {
    background: rgba(255, 77, 79, 0.1);
    border-color: rgba(255, 77, 79, 0.3);
    color: #ff4d4f;
}
.action-btn--danger:hover { background: rgba(255, 77, 79, 0.2); }
</style>
