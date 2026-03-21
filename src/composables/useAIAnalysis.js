import { ref, onUnmounted } from 'vue'
import { analyzeRisksWithLLM } from '@/services/aiService'
import {
    fetchStockDetails,
    fetchStockNews,
    fetchStockConcepts,
    fetchMarketIndices,
    fetchKlineData,
    fetchMacroNews
} from '@/services/stockApi'

export function useAIAnalysis ({
    currentStock,
    currentCode,
    klineData,
    activePeriod,
    sidebarStockNews,
    sidebarMacroNews,
    marketGroups
}) {
    const showAIModal = ref(false)
    const isAnalyzing = ref(false)
    const aiReport = ref(null)

    // Hacker Effect State
    const hackerLines = ref([])
    let hackerTimer = null
    const HACKER_TEXTS = [
        "INITIALIZING QUANTUM CORE...",
        "ESTABLISHING SECURE CONNECTION TO EXCHANGE NODES...",
        "DECRYPTING ORDER FLOW DATA...",
        "ANALYZING DARK POOL TRANSACTIONS...",
        "CALCULATING ALPHA FACTORS...",
        "RUNNING MONTE CARLO SIMULATIONS...",
        "SCANNING FOR INSTITUTIONAL FOOTPRINTS...",
        "PARSING NEWS SENTIMENT MATRIX...",
        "DETECTING MARKET ANOMALIES...",
        "SYNCHRONIZING GLOBAL MACRO DATA...",
        "OPTIMIZING RISK PARITY MODEL..."
    ]

    const startAIAnalysis = async (forceRefresh = false, silent = false) => {
        if (!currentStock.value) return
        if (isAnalyzing.value) return // 防重入
        const curPrice = currentStock.value.price

        if (!silent) showAIModal.value = true

        // 1. Local Persistence Cache Check (Smart Cache v2)
        const todayStr = new Date().toISOString().split('T')[0].replace(/-/g, '')
        const cacheKey = `MOLICA_REPORT_${todayStr}_${currentCode.value}`
        const cachedRaw = localStorage.getItem(cacheKey)

        if (cachedRaw && !forceRefresh) {
            try {
                const cacheData = JSON.parse(cachedRaw)
                const CACHE_TTL = 30 * 60 * 1000
                const isFresh = (Date.now() - (cacheData.timestamp || 0)) < CACHE_TTL

                let isStable = true
                if (cacheData.refPrice && curPrice) {
                    const deviation = Math.abs((curPrice - cacheData.refPrice) / cacheData.refPrice)
                    if (deviation > 0.02) isStable = false
                }

                if (isFresh && isStable && cacheData.report) {
                    console.log("[SmartCache] Hit! Fresh & Stable.")
                    aiReport.value = cacheData.report
                    isAnalyzing.value = false
                    return
                } else {
                    console.log(`[SmartCache] Miss. Fresh:${isFresh} Stable:${isStable}`)
                    localStorage.removeItem(cacheKey)
                }
            } catch (e) {
                console.warn("Invalid cache found, re-analyzing...")
                localStorage.removeItem(cacheKey)
            }
        }

        isAnalyzing.value = true
        aiReport.value = null

        // Start Hacker Matrix Effect (skip in silent mode)
        if (!silent) {
            hackerLines.value = []
            if (hackerTimer) cancelAnimationFrame(hackerTimer)
            let lastHackerTime = 0
            const hackerLoop = (timestamp) => {
                if (timestamp - lastHackerTime >= 120) {
                    lastHackerTime = timestamp
                    const ts = new Date().toISOString().split('T')[1].substring(0, 8)
                    const hex = Math.floor(Math.random() * 65535).toString(16).toUpperCase().padStart(4, '0')
                    const text = HACKER_TEXTS[Math.floor(Math.random() * HACKER_TEXTS.length)]
                    hackerLines.value = [...hackerLines.value.slice(-14), `[${ts}] PTR:${hex} >> ${text}`]
                }
                hackerTimer = requestAnimationFrame(hackerLoop)
            }
            hackerTimer = requestAnimationFrame(hackerLoop)
        }

        try {
            const minTime = silent ? Promise.resolve() : new Promise(resolve => setTimeout(resolve, 2500))

            // Use sidebar data if available, otherwise fetch fresh
            const [details, news, concepts, marketIndices, globalIndices, dailyKline, macroNews] = await Promise.all([
                fetchStockDetails(currentCode.value),
                sidebarStockNews.value.length > 0 ? Promise.resolve(sidebarStockNews.value) : fetchStockNews(currentCode.value),
                fetchStockConcepts(currentCode.value),
                marketGroups.value.length > 0 ? Promise.resolve(marketGroups.value.flatMap(g => g.items)) : fetchMarketIndices().then(groups => groups.flatMap(g => g.items)),
                Promise.resolve([]),
                activePeriod.value === 'min'
                    ? fetchKlineData(currentCode.value, 'day').then(raw => raw.map(d => [d[0], d[1], d[2], d[4], d[3], d[5]]))
                    : Promise.resolve(klineData.value),
                sidebarMacroNews.value.length > 0 ? Promise.resolve(sidebarMacroNews.value) : fetchMacroNews(),
                minTime
            ])

            const stockInfo = {
                name: currentStock.value.name,
                code: currentCode.value,
                price: currentStock.value.price,
                changePercent: ((currentStock.value.price - currentStock.value.preClose) / currentStock.value.preClose * 100).toFixed(2)
            }

            const report = await analyzeRisksWithLLM(stockInfo, details, dailyKline, news, concepts, marketIndices, globalIndices, macroNews)
            aiReport.value = { ...report, code: currentCode.value }

            try {
                const cachePayload = {
                    report: aiReport.value,
                    timestamp: Date.now(),
                    refPrice: currentStock.value.price
                }
                localStorage.setItem(cacheKey, JSON.stringify(cachePayload))
            } catch (e) {
                console.warn("Quota exceeded, failed to cache report")
            }

        } catch (e) {
            console.error(e)
            aiReport.value = { error: true, summary: "分析失败，请稍后重试。" }
        } finally {
            cancelAnimationFrame(hackerTimer)
            isAnalyzing.value = false
        }
    }

    onUnmounted(() => {
        cancelAnimationFrame(hackerTimer)
    })

    return {
        showAIModal,
        isAnalyzing,
        aiReport,
        hackerLines,
        startAIAnalysis
    }
}
