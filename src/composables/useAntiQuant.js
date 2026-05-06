import { ref, watch, computed } from 'vue'
import { scanQuantFeatures, analyzeQuant } from '@/services/antiQuantApi'
import { searchStocks } from '@/services/stockApi'
import { useMarketData } from '@/composables/useMarketData'

// --- 模块级单例 refs（跨路由共享） ---
const STORAGE_KEY_SCAN = 'molica_aq_scan'
const STORAGE_KEY_CONFIG = 'molica_aq_config'
const STORAGE_KEY_TIMESTAMP = 'molica_aq_timestamp'

const scanResults = ref(loadFromStorage(STORAGE_KEY_SCAN, { qualified: [], unqualified: [], total: 0 }))
const scanTimestamp = ref(loadFromStorage(STORAGE_KEY_TIMESTAMP, null))
const quantConfig = ref(loadFromStorage(STORAGE_KEY_CONFIG, {
    turnoverHigh: 20,
    turnoverMid: 15,
    turnoverLow: 10,
    changeHigh: 9,
    changeLow: 5,
    amplitudeThreshold: 8,
    volumeThreshold: 500000,
    qualifyScore: 50,
}))
const activeNav = ref('anti-quant')
const activeTab = ref('basic')
const scanning = ref(false)
const scanProgress = ref({ current: 0, total: 0, stockName: '' })
const searchQuery = ref('')
const searchResults = ref([])
const searchLoading = ref(false)

// --- 持久化 ---
watch(scanResults, (v) => localStorage.setItem(STORAGE_KEY_SCAN, JSON.stringify(v)), { deep: true })
watch(scanTimestamp, (v) => localStorage.setItem(STORAGE_KEY_TIMESTAMP, JSON.stringify(v)))
watch(quantConfig, (v) => localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(v)), { deep: true })

function loadFromStorage(key, fallback) {
    try {
        const raw = localStorage.getItem(key)
        return raw ? JSON.parse(raw) : fallback
    } catch { return fallback }
}

export function useAntiQuant() {
    const { watchlist, searchAndAddStock } = useMarketData()

    const qualifiedCount = computed(() => scanResults.value.qualified?.length || 0)
    const unqualifiedCount = computed(() => scanResults.value.unqualified?.length || 0)

    const startScan = async (onProgress) => {
        scanning.value = true
        scanProgress.value = { current: 0, total: 0, stockName: '' }
        try {
            const result = await scanQuantFeatures((current, total, stockName) => {
                scanProgress.value = { current, total, stockName }
                onProgress?.(current, total, stockName)
            })
            scanResults.value = {
                qualified: result.qualified,
                unqualified: result.unqualified,
                total: result.total,
            }
            scanTimestamp.value = Date.now()
        } finally {
            scanning.value = false
        }
    }

    const doSearch = async (query) => {
        const q = String(query || '').trim()
        if (!q) { searchResults.value = []; return [] }
        searchLoading.value = true
        try {
            const results = await searchStocks(q)
            searchResults.value = results
            return results
        } finally {
            searchLoading.value = false
        }
    }

    const addToWatchlist = async (stock) => {
        const exists = watchlist.value.find(s => s.code === stock.code)
        if (exists) return false
        watchlist.value = [{ code: stock.code, name: stock.name, price: stock.price || 0, preClose: 0 }, ...watchlist.value]
        return true
    }

    const updateConfig = (newConfig) => {
        quantConfig.value = { ...quantConfig.value, ...newConfig }
    }

    const resetConfig = () => {
        quantConfig.value = {
            turnoverHigh: 20,
            turnoverMid: 15,
            turnoverLow: 10,
            changeHigh: 9,
            changeLow: 5,
            amplitudeThreshold: 8,
            volumeThreshold: 500000,
            qualifyScore: 50,
        }
    }

    return {
        // state
        scanResults,
        scanTimestamp,
        quantConfig,
        activeNav,
        activeTab,
        scanning,
        scanProgress,
        searchQuery,
        searchResults,
        searchLoading,
        // computed
        qualifiedCount,
        unqualifiedCount,
        // actions
        startScan,
        doSearch,
        addToWatchlist,
        updateConfig,
        resetConfig,
        analyzeQuant,
    }
}
