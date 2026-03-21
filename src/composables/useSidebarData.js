import { ref, watch } from 'vue'
import {
  fetchMarketIndices,
  fetchMacroNews,
  fetchStockNews,
  fetchStockAnnouncements,
  fetchIndustryNews,
} from '@/services/stockApi'

const NEWS_INTERVAL = 120000

// --- 模块级单例 refs ---
const marketGroups = ref([])
const macroNews = ref([])
const stockNews = ref([])
const stockAnnouncements = ref([])
const industryNews = ref([])
const newsLoading = ref(false)
const currentNewsCode = ref(null)

let newsTimer = null
let _codeWatcherBound = false
let _marketFetched = false

// 大盘数据按需获取一次（AI 分析上下文用），不轮询
const ensureMarketData = async () => {
  if (_marketFetched) return
  _marketFetched = true
  try {
    const groups = await fetchMarketIndices()
    if (Array.isArray(groups) && groups.length) {
      marketGroups.value = groups
    }
  } catch (e) {
    console.warn('[Sidebar] fetchMarketIndices failed:', e)
    _marketFetched = false
  }
}

const fetchNewsData = async () => {
  if (typeof document !== 'undefined' && document.hidden) return

  newsLoading.value = true

  const macroPromise = fetchMacroNews().catch(e => {
    console.warn('[Sidebar] fetchMacroNews failed:', e)
    return null
  })

  const stockPromise = currentNewsCode.value
    ? Promise.all([
        fetchStockNews(currentNewsCode.value),
        fetchStockAnnouncements(currentNewsCode.value),
        fetchIndustryNews(currentNewsCode.value),
      ]).catch(e => {
        console.warn('[Sidebar] fetchStockNews failed:', e)
        return null
      })
    : Promise.resolve(null)

  const [macro, stockResult] = await Promise.all([macroPromise, stockPromise])

  if (Array.isArray(macro) && macro.length) {
    macroNews.value = macro
  }
  if (stockResult) {
    const [sNews, sAnnouncements, iNews] = stockResult
    if (Array.isArray(sNews) && sNews.length) stockNews.value = sNews
    if (Array.isArray(sAnnouncements)) stockAnnouncements.value = sAnnouncements
    if (Array.isArray(iNews)) industryNews.value = iNews
  }

  newsLoading.value = false
}

const stopNewsPolling = () => {
  if (newsTimer) { clearInterval(newsTimer); newsTimer = null }
}

const startNewsPolling = () => {
  stopNewsPolling()
  fetchNewsData()
  newsTimer = setInterval(fetchNewsData, NEWS_INTERVAL)
}

const setNewsStockCode = (code) => {
  currentNewsCode.value = code
  stockNews.value = []
  stockAnnouncements.value = []
  industryNews.value = []
  fetchNewsData()
}

export function useSidebarData(currentCodeRef = null) {
  // 只注册一次 currentCode watcher，防止多组件调用导致重复
  if (currentCodeRef && !_codeWatcherBound) {
    _codeWatcherBound = true
    watch(currentCodeRef, (code) => {
      if (code) setNewsStockCode(code)
    }, { immediate: true })
  }

  return {
    marketGroups,
    macroNews,
    stockNews,
    stockAnnouncements,
    industryNews,
    newsLoading,
    setNewsStockCode,
    startNewsPolling,
    stopNewsPolling,
    ensureMarketData,
  }
}
