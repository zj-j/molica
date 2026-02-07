<script setup>
import { computed, defineProps } from 'vue'

const props = defineProps({
    orderBook: {
        type: Object,
        default: null
    },
    currentPrice: {
        type: Number,
        default: 0
    }
})

// Computed for Depth Visualization
const maxDepthVol = computed(() => {
    if (!props.orderBook) return 1
    let max = 0
    if (props.orderBook.asks) props.orderBook.asks.forEach(a => max = Math.max(max, a.v))
    if (props.orderBook.bids) props.orderBook.bids.forEach(b => max = Math.max(max, b.v))
    return max > 0 ? max : 1
})
</script>

<template>
    <div class="panel-section depth-section">
        <h3>市场深度 (MARKET DEPTH)</h3>
        <div v-if="orderBook" class="order-book-split">
            <!-- Left Column: Bids (Buy) -->
            <div class="book-col bids-col">
                <div class="col-header">买盘 (Bids)</div>
                <div v-for="(item, i) in orderBook.bids" :key="'bid-'+i" class="book-row">
                    <div class="depth-fill bid-bg" :style="{width: (item.v / maxDepthVol * 100) + '%'}"></div>
                    <span class="label">买{{ i+1 }}</span>
                    <span class="price text-up">{{ item.p > 0 ? item.p.toFixed(2) : '--' }}</span>
                    <span class="vol">{{ item.v > 0 ? item.v : '-' }}</span>
                </div>
            </div>

            <!-- Middle Divider / Current Price -->
            <div class="center-axis">
                <div class="spread-p">{{ currentPrice.toFixed(2) }}</div>
            </div>

            <!-- Right Column: Asks (Sell) -->
            <div class="book-col asks-col">
                <div class="col-header">卖盘 (Asks)</div>
                <div v-for="(item, i) in orderBook.asks" :key="'ask-'+i" class="book-row">
                    <div class="depth-fill ask-bg" :style="{width: (item.v / maxDepthVol * 100) + '%'}"></div>
                    <span class="label">卖{{ i+1 }}</span>
                    <span class="price text-down">{{ item.p > 0 ? item.p.toFixed(2) : '--' }}</span>
                    <span class="vol">{{ item.v > 0 ? item.v : '-' }}</span>
                </div>
            </div>
        </div>
        <div v-else class="empty-state">
            <div class="scanner"></div>
            连接交易所 L2 数据流...
        </div>
    </div>
</template>

<style scoped>
.panel-section {
    flex: 1;
    min-width: 240px;
    border-right: 1px solid #333;
    padding: 12px;
    display: flex;
    flex-direction: column;
}

.panel-section h3 {
    margin: 0 0 12px 0;
    font-size: 12px;
    color: #666;
    font-weight: normal;
}

.empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #444;
    font-size: 10px;
}
.scanner {
    width: 40px;
    height: 1px;
    background: #00f3ff;
    box-shadow: 0 0 5px #00f3ff;
    animation: scan 1s infinite alternate;
    margin-bottom: 8px;
}
@keyframes scan {
    from {
        width: 10px;
        opacity: 0.2;
    }
    to {
        width: 40px;
        opacity: 1;
    }
}

/* Order Book Split Layout */
.order-book-split {
    display: flex;
    justify-content: space-between;
    gap: 4px;
    height: 100%;
}
.book-col {
    flex: 1;
    display: flex;
    flex-direction: column;
}
.col-header {
    text-align: center;
    font-size: 10px;
    color: #666;
    margin-bottom: 4px;
    text-transform: uppercase;
    border-bottom: 1px solid #333;
}
.center-axis {
    width: 0;
    border-left: 1px dashed #333;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    margin: 0 2px;
}
.center-axis .spread-p {
    position: absolute;
    background: #000;
    padding: 2px 4px;
    color: #fff;
    font-size: 11px;
    font-weight: bold;
    border: 1px solid #333;
    white-space: nowrap;
    z-index: 10;
}

.book-col .book-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: relative;
    height: 20px;
    margin-bottom: 1px;
    font-family: "Share Tech Mono", monospace;
    font-size: 11px;
}
.book-col .book-row:hover {
    background: rgba(255, 255, 255, 0.05);
}

.bids-col .book-row {
    flex-direction: row;
}
.asks-col .book-row {
    flex-direction: row;
}

.book-row .label {
    width: 20px;
    color: #888;
    z-index: 2;
    font-size: 10px;
}
.book-row .price {
    flex: 1;
    text-align: right;
    z-index: 2;
    font-weight: bold;
    padding-right: 4px;
}
.book-row .vol {
    width: 30px;
    text-align: right;
    color: #aaa;
    z-index: 2;
    font-size: 10px;
}

.depth-fill {
    position: absolute;
    top: 0;
    bottom: 0;
    right: 0;
    opacity: 0.2;
    z-index: 1;
    transition: width 0.3s ease;
}
.ask-bg {
    background: #00cc00;
}
.bid-bg {
    background: #ff3333;
}
.text-up {
    color: #ff3333;
}
.text-down {
    color: #00cc00;
}
</style>