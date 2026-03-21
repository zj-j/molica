<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  macroNews: { type: Array, default: () => [] },
  stockNews: { type: Array, default: () => [] },
  stockAnnouncements: { type: Array, default: () => [] },
  industryNews: { type: Array, default: () => [] },
  currentStockName: { type: String, default: '' },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['refresh'])

const activeTab = ref('stock')

const filteredStockNews = computed(() =>
  props.stockNews.filter(item => item.title && item.title.trim())
)
const filteredMacroNews = computed(() =>
  props.macroNews.filter(item => item.title && item.title.trim())
)
const filteredAnnouncements = computed(() =>
  props.stockAnnouncements.filter(item => item.title && item.title.trim())
)
const filteredIndustryNews = computed(() =>
  props.industryNews.filter(item => item.title && item.title.trim())
)

const stockTabTotal = computed(() =>
  filteredStockNews.value.length + filteredIndustryNews.value.length + filteredAnnouncements.value.length
)

const openLink = (url) => {
  if (!url) return
  window.open(url, '_blank', 'noopener')
}

const formatTime = (dateStr) => {
  if (!dateStr) return ''
  const match = dateStr.match(/(\d{2}:\d{2})/)
  if (match) return match[1]
  return dateStr.substring(5, 10)
}

const isRecent = (dateStr) => {
  if (!dateStr) return false
  try {
    let d = new Date(dateStr)
    if (!isNaN(d.getTime())) {
      return (Date.now() - d.getTime()) < 3600000
    }
    const match = dateStr.match(/^(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})$/)
    if (match) {
      const now = new Date()
      d = new Date(now.getFullYear(), parseInt(match[1]) - 1, parseInt(match[2]), parseInt(match[3]), parseInt(match[4]))
      return (Date.now() - d.getTime()) < 3600000
    }
    return false
  } catch { return false }
}
</script>

<template>
  <div class="news-panel">
    <div class="panel-header">
      <div class="tab-bar">
        <button
          class="tab-btn"
          :class="{ active: activeTab === 'stock' }"
          @click="activeTab = 'stock'"
        >
          个股资讯
        </button>
        <button
          class="tab-btn"
          :class="{ active: activeTab === 'macro' }"
          @click="activeTab = 'macro'"
        >
          宏观新闻
        </button>
      </div>
      <div class="header-right">
        <button class="refresh-btn" :class="{ spinning: loading }" @click="emit('refresh')" title="刷新">↻</button>
        <span class="news-total">
          共 {{ activeTab === 'stock' ? stockTabTotal : filteredMacroNews.length }} 条
        </span>
      </div>
    </div>

    <div class="panel-body">
      <transition name="fade" mode="out-in">
      <!-- Loading -->
      <div v-if="loading" key="loading" class="loading-overlay">
        <span class="loading-dot">&#8226; &#8226; &#8226;</span>
        加载中
      </div>
      <div v-else key="content">
      <!-- Stock News (3 sections) -->
      <div v-if="activeTab === 'stock'" class="news-list">
        <div v-if="!currentStockName" class="empty-hint">选择股票查看相关资讯</div>
        <template v-else>
          <!-- 个股动态 -->
          <div class="section-label">个股动态</div>
          <div v-if="filteredStockNews.length === 0" class="empty-hint small">
            暂无 {{ currentStockName }} 相关动态
          </div>
          <div
            v-for="(item, i) in filteredStockNews"
            :key="'s-' + i"
            class="news-row"
            :class="{ fresh: isRecent(item.date) }"
            @click="openLink(item.url)"
          >
            <div class="dot" :class="{ pulse: i === 0 }"></div>
            <div class="row-title">{{ item.title }}</div>
            <div class="row-meta">
              <span class="meta-source">{{ item.source }}</span>
              <span class="meta-time">{{ formatTime(item.date) }}</span>
            </div>
          </div>

          <!-- 行业资讯 -->
          <div class="section-label">行业资讯</div>
          <div v-if="filteredIndustryNews.length === 0" class="empty-hint small">
            暂无行业相关资讯
          </div>
          <div
            v-for="(item, i) in filteredIndustryNews"
            :key="'i-' + i"
            class="news-row"
            @click="openLink(item.url)"
          >
            <div class="dot"></div>
            <span class="type-tag tag-industry">行业</span>
            <div class="row-title">{{ item.title }}</div>
            <div class="row-meta">
              <span class="meta-source">{{ item.source }}</span>
              <span class="meta-time">{{ formatTime(item.date) }}</span>
            </div>
          </div>

          <!-- 公告 -->
          <div class="section-label">公告</div>
          <div v-if="filteredAnnouncements.length === 0" class="empty-hint small">
            暂无公告信息
          </div>
          <div
            v-for="(item, i) in filteredAnnouncements"
            :key="'a-' + i"
            class="news-row"
            @click="openLink(item.url)"
          >
            <div class="dot"></div>
            <span class="type-tag tag-announcement">公告</span>
            <div class="row-title">{{ item.title }}</div>
            <div class="row-meta">
              <span class="meta-source">{{ item.source }}</span>
              <span class="meta-time">{{ formatTime(item.date) }}</span>
            </div>
          </div>
        </template>
      </div>

      <!-- Macro News -->
      <div v-if="activeTab === 'macro'" class="news-list">
        <div v-if="filteredMacroNews.length === 0" class="empty-hint">
          <span class="loading-dot">&#8226; &#8226; &#8226;</span>
          加载市场快讯
        </div>
        <div
          v-else
          v-for="(item, i) in filteredMacroNews"
          :key="'m-' + i"
          class="news-row"
          :class="{ fresh: isRecent(item.date), important: item.level === 'A' || item.level === 'B' }"
          @click="openLink(item.url)"
        >
          <div class="dot" :class="{ pulse: i === 0, hot: item.level === 'A' }"></div>
          <span v-if="item.level === 'A'" class="level-tag level-a">重大</span>
          <span v-else-if="item.level === 'B'" class="level-tag level-b">重要</span>
          <div class="row-title">{{ item.title }}</div>
          <div class="row-meta">
            <span class="meta-source">{{ item.source }}</span>
            <span class="meta-time">{{ formatTime(item.date) }}</span>
          </div>
        </div>
      </div>
      </div>
      </transition>
    </div>
  </div>
</template>

<style scoped>
.news-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #000;
  min-height: 0;
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  height: 38px;
  border-bottom: 1px solid #262626;
  flex-shrink: 0;
}

.tab-bar {
  display: flex;
  gap: 2px;
}

.tab-btn {
  background: transparent;
  border: none;
  color: #666;
  font-size: 12px;
  padding: 6px 14px;
  cursor: pointer;
  transition: all 0.2s;
  border-bottom: 2px solid transparent;
  letter-spacing: 1px;
}
.tab-btn:hover {
  color: #aaa;
}
.tab-btn.active {
  color: rgba(67, 214, 255, 0.9);
  border-bottom-color: rgba(67, 214, 255, 0.65);
  background: rgba(67, 214, 255, 0.06);
}

.news-total {
  font-size: 10px;
  color: rgba(67, 214, 255, 0.5);
  font-family: monospace;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.refresh-btn {
  background: transparent;
  border: 1px solid rgba(67, 214, 255, 0.2);
  color: rgba(67, 214, 255, 0.5);
  font-size: 14px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 4px;
  transition: all 0.2s;
  padding: 0;
}
.refresh-btn:hover {
  color: rgba(67, 214, 255, 0.9);
  border-color: rgba(67, 214, 255, 0.5);
  background: rgba(67, 214, 255, 0.08);
}
.refresh-btn.spinning {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.loading-overlay {
  padding: 24px 16px;
  text-align: center;
  color: rgba(235, 245, 255, 0.35);
  font-size: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.panel-body::-webkit-scrollbar { display: none; }

.news-list {
  padding: 4px 0;
}

.section-label {
  padding: 6px 16px 2px;
  font-size: 10px;
  color: rgba(67, 214, 255, 0.55);
  letter-spacing: 1px;
  text-transform: uppercase;
  border-top: 1px solid #1a1a1a;
  margin-top: 4px;
}
.section-label:first-child {
  border-top: none;
  margin-top: 0;
}

.news-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  cursor: pointer;
  transition: background 0.15s;
  min-height: 36px;
}
.news-row:hover {
  background: rgba(67, 214, 255, 0.05);
}
.news-row.fresh .row-title {
  color: rgba(235, 245, 255, 0.85);
}
.news-row.important .row-title {
  color: rgba(235, 245, 255, 0.9);
  font-weight: 500;
}

.dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgba(67, 214, 255, 0.35);
  flex-shrink: 0;
}
.dot.hot {
  background: #ff4d4f;
  box-shadow: 0 0 6px rgba(255, 77, 79, 0.5);
}
.dot.pulse {
  background: #00f3ff;
  box-shadow: 0 0 6px rgba(0, 243, 255, 0.5);
  animation: dotPulse 2s ease-in-out infinite;
}

@keyframes dotPulse {
  0%, 100% { opacity: 1; box-shadow: 0 0 4px rgba(0, 243, 255, 0.4); }
  50% { opacity: 0.6; box-shadow: 0 0 8px rgba(0, 243, 255, 0.7); }
}

.type-tag {
  font-size: 9px;
  padding: 0 4px;
  border-radius: 2px;
  font-weight: 600;
  letter-spacing: 1px;
  flex-shrink: 0;
}
.tag-industry {
  color: #1890ff;
  background: rgba(24, 144, 255, 0.12);
  border: 1px solid rgba(24, 144, 255, 0.25);
}
.tag-announcement {
  color: #faad14;
  background: rgba(250, 173, 20, 0.1);
  border: 1px solid rgba(250, 173, 20, 0.2);
}

.level-tag {
  font-size: 9px;
  padding: 0 4px;
  border-radius: 2px;
  font-weight: 600;
  letter-spacing: 1px;
  flex-shrink: 0;
}
.level-a {
  color: #ff4d4f;
  background: rgba(255, 77, 79, 0.12);
  border: 1px solid rgba(255, 77, 79, 0.25);
}
.level-b {
  color: #faad14;
  background: rgba(250, 173, 20, 0.1);
  border: 1px solid rgba(250, 173, 20, 0.2);
}

.row-title {
  flex: 1;
  font-size: 12px;
  color: rgba(235, 245, 255, 0.55);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  line-height: 1.5;
}

.row-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  font-size: 10px;
  color: rgba(235, 245, 255, 0.25);
}

.meta-source {
  padding: 0 4px;
  border-radius: 2px;
  background: rgba(120, 180, 255, 0.06);
}

.meta-time {
  font-family: monospace;
  color: rgba(67, 214, 255, 0.45);
}

.empty-hint {
  padding: 24px 16px;
  text-align: center;
  color: rgba(235, 245, 255, 0.25);
  font-size: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.empty-hint.small {
  padding: 8px 16px;
  font-size: 11px;
}

.loading-dot {
  color: rgba(67, 214, 255, 0.4);
  letter-spacing: 4px;
  animation: loadBlink 1.5s ease-in-out infinite;
}

@keyframes loadBlink {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 1; }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.news-row {
  animation: rowFadeIn 0.3s ease both;
}
@keyframes rowFadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
