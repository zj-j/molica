<script setup>
import { formatNum, getDeltaClass, getPercent } from '@/utils/format'

defineProps({
  watchlist: { type: Array, required: true },
  currentCode: { type: String, default: '' },
})

const emit = defineEmits(['select', 'remove'])
</script>

<template>
  <div class="stock-list">
    <div
      v-for="stock in watchlist"
      :key="stock.code"
      class="stock-item"
      :class="{ active: currentCode === stock.code }"
      @click="emit('select', stock.code)"
    >
      <button
        class="delete-btn"
        @click.stop="emit('remove', stock.code)"
        title="移除自选"
      >
        <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <line x1="2" y1="2" x2="10" y2="10" />
          <line x1="10" y1="2" x2="2" y2="10" />
        </svg>
      </button>
      <div class="row header">
        <span class="name">{{ stock.name }}</span>
        <span class="price" :class="getDeltaClass(stock.price, stock.preClose)">
          {{ formatNum(stock.price) }}
        </span>
      </div>
      <div class="row meta">
        <span class="code">{{ stock.code }}</span>
        <span class="change" :class="getDeltaClass(stock.price, stock.preClose)">
          {{ getPercent(stock.price, stock.preClose) }}
        </span>
      </div>
    </div>
    <div v-if="watchlist.length === 0" class="stock-list-empty">
      搜索添加自选股票
    </div>
  </div>
</template>

<style scoped>
.stock-list {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.stock-list::-webkit-scrollbar { display: none; }

.stock-list-empty {
  padding: 24px 16px;
  text-align: center;
  color: var(--text-3, rgba(235,245,255,0.32));
  font-size: 12px;
}

.stock-item {
  position: relative;
  padding: 12px 28px 12px 16px;
  border-bottom: 1px solid rgba(120, 180, 255, 0.08);
  cursor: pointer;
  transition: all 0.2s ease;
  overflow: hidden;
}
.stock-item:hover {
  background: rgba(67, 214, 255, 0.06);
  border-left: 2px solid rgba(67, 214, 255, 0.45);
}
.stock-item.active {
  background: rgba(0, 243, 255, 0.1);
  border-left: 2px solid #00f3ff;
  box-shadow: inset 0 0 15px rgba(0, 243, 255, 0.1);
}

.delete-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-3, rgba(235,245,255,0.32));
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s, background 0.2s, color 0.2s;
  z-index: 10;
}
.stock-item:hover .delete-btn { opacity: 1; }
.delete-btn:hover { background: rgba(255, 84, 104, 0.15); color: #ff5468; }
.delete-btn:active { background: rgba(255, 84, 104, 0.3); color: #ff5468; }

.row { display: flex; justify-content: space-between; margin-bottom: 4px; }
.name { font-weight: 500; font-size: 14px; }
.code { font-size: 12px; color: #666; }
.change { font-size: 12px; }

.text-up { color: #ff4d4f !important; }
.text-down { color: #52c41a !important; }
</style>
