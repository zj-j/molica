import { ref, watch } from "vue";
import {
    fetchMinData,
    fetchKlineData,
    searchStocks,
    fetchOrderBook,
    fetchBatchQuotes,
} from "@/services/stockApi";
import { normalizeMinData, normalizeKlineData } from "@/utils/format";
import { usePortfolio } from "@/composables/usePortfolio";

/**
 * useMarketData
 * 负责数据的获取、轮询和标准化，充当 ViewModel 层（单例模式，跨路由共享状态）
 */

// --- 模块级单例 refs ---
const watchlist = ref(
    JSON.parse(localStorage.getItem("molica_watchlist") || '[]'),
)
const currentCode = ref("")
const currentPeriod = ref("min")
const currentStock = ref(null)
const klineData = ref([])
const orderBook = ref(null)
const marketStatus = ref("CLOSED")
const isPolling = ref(false)

// --- 持久化（只注册一次）---
watch(watchlist, (v) => localStorage.setItem("molica_watchlist", JSON.stringify(v)))

// --- 非响应式内部状态 ---
let pollTimer = null
let lastDataSignature = null
let abortController = null

export function useMarketData() {
    const portfolio = usePortfolio()

    const abortPending = () => {
        if (abortController) {
            abortController.abort()
            abortController = null
        }
    }

    const switchStock = async (
        code = currentCode.value,
        period = currentPeriod.value,
    ) => {
        abortPending()
        currentCode.value = code
        currentPeriod.value = period

        const stock = [...watchlist.value, ...portfolio.holdings.value].find(
            (s) => s.code === code,
        )
        if (stock) {
            currentStock.value = stock
        } else {
            if (!currentStock.value || currentStock.value.code !== code) {
                currentStock.value = {
                    code,
                    name: "Loading...",
                    price: 0,
                    preClose: 0,
                }
            }
        }
        lastDataSignature = null
        await updateData()
    }

    const updateData = async () => {
        if (!currentCode.value) return

        abortPending()
        abortController = new AbortController()
        const { signal } = abortController

        try {
            const book = await fetchOrderBook(currentCode.value)
            if (signal.aborted) return
            if (book) {
                orderBook.value = book
                if (currentStock.value && book.price > 0) {
                    currentStock.value = { ...currentStock.value, price: book.price }
                }
            }

            if (currentPeriod.value === "min") {
                const { data, prePrice } = await fetchMinData(currentCode.value)
                if (signal.aborted) return

                const lastBar = data.length > 0 ? data[data.length - 1] : null
                const newSignature = `MIN|${prePrice}|${data.length}|${
                    lastBar ? lastBar.time + "_" + lastBar.vol + "_" + lastBar.price : "empty"
                }`

                if (newSignature === lastDataSignature) return
                lastDataSignature = newSignature

                if (currentStock.value) {
                    currentStock.value = { ...currentStock.value, preClose: prePrice }
                    if (data.length > 0) {
                        currentStock.value = { ...currentStock.value, price: data[data.length - 1].price }
                    }
                }

                klineData.value = normalizeMinData(data)
            } else {
                const data = await fetchKlineData(currentCode.value, currentPeriod.value)
                if (signal.aborted) return

                const lastBar = data.length > 0 ? data[data.length - 1] : null
                const newSignature = `KLINE|${currentPeriod.value}|${data.length}|${
                    lastBar ? lastBar[0] + "_" + lastBar[2] : "empty"
                }`

                if (newSignature === lastDataSignature) return
                lastDataSignature = newSignature

                if (data.length > 0) {
                    const last = data[data.length - 1]
                    if (currentStock.value) {
                        currentStock.value = { ...currentStock.value, price: last[2] }
                    }
                }

                klineData.value = normalizeKlineData(data)
            }
        } catch (e) {
            if (e.name === 'AbortError') return
            console.error("Fetch Data Failed:", e)
        }
    }

    const refreshWatchlistQuotes = async () => {
        const codes = watchlist.value.map((s) => s.code).filter(Boolean)
        if (codes.length === 0) return
        try {
            const quotes = await fetchBatchQuotes(codes)
            if (!quotes || Object.keys(quotes).length === 0) return
            watchlist.value = watchlist.value.map((s) => {
                const q = quotes[s.code]
                if (!q) return s
                return {
                    ...s,
                    price: q.price || s.price,
                    preClose: q.preClose || s.preClose,
                    name: q.name || s.name,
                }
            })
        } catch (e) {
            console.warn("refreshWatchlistQuotes error:", e)
        }
    }

    const checkMarketStatus = () => {
        const now = new Date()
        const day = now.getDay()
        if (day === 0 || day === 6) return "CLOSED"

        const hours = now.getHours()
        const minutes = now.getMinutes()
        const t = hours * 100 + minutes

        if (t >= 915 && t < 930) return "PRE"
        if (t >= 930 && t < 1130) return "TRADING"
        if (t >= 1130 && t < 1300) return "BREAK"
        if (t >= 1300 && t < 1500) return "TRADING"
        return "CLOSED"
    }

    const startPolling = () => {
        if (isPolling.value) return
        isPolling.value = true

        const loop = async () => {
            if (!isPolling.value) return

            // 页面不可见时跳过网络请求，只调度下次检查
            if (typeof document !== 'undefined' && document.hidden) {
                pollTimer = setTimeout(loop, 10000)
                return
            }

            marketStatus.value = checkMarketStatus()

            try {
                await Promise.all([updateData(), refreshWatchlistQuotes()])
                if (marketStatus.value === "TRADING") {
                    portfolio.scanPositionRisks()
                }
            } catch (e) {
                console.error("Polling error:", e)
            }

            if (!isPolling.value) return

            let interval = 10000
            const s = marketStatus.value
            if (s === "TRADING" || s === "PRE") {
                interval = 5000
            } else if (s === "BREAK") {
                interval = 60000
            } else {
                interval = 120000
            }

            pollTimer = setTimeout(loop, interval)
        }

        loop()
    }

    const stopPolling = () => {
        isPolling.value = false
        abortPending()
        if (pollTimer) {
            clearTimeout(pollTimer)
            pollTimer = null
        }
    }

    const searchAndAddStock = async (query) => {
        if (!query) return null

        const results = await searchStocks(query)
        if (results.length === 0) return null

        const target = results[0]
        const code = target.code

        const exists = [...watchlist.value, ...portfolio.holdings.value].find(
            (s) => s.code === code,
        )
        if (exists) return exists

        const newStock = { code, name: target.name, price: 0, preClose: 0 }
        watchlist.value = [newStock, ...watchlist.value]
        return newStock
    }

    const updateHolding = (code, cost, amount) => {
        const index = portfolio.holdings.value.findIndex((h) => h.code === code)
        if (index >= 0) {
            portfolio.holdings.value = portfolio.holdings.value.map((h, i) =>
                i === index
                    ? { ...h, cost: parseFloat(cost), amount: parseInt(amount) }
                    : h
            )
        } else {
            const stock = watchlist.value.find((s) => s.code === code) || currentStock.value
            if (stock && stock.code === code) {
                portfolio.holdings.value = [
                    ...portfolio.holdings.value,
                    { ...stock, cost: parseFloat(cost), amount: parseInt(amount) },
                ]
            }
        }
    }

    const removeStock = (code, listType) => {
        if (listType === "watchlist") {
            watchlist.value = watchlist.value.filter((s) => s.code !== code)
        } else if (listType === "holdings") {
            portfolio.holdings.value = portfolio.holdings.value.filter((s) => s.code !== code)
        }
    }

    return {
        watchlist,
        currentCode,
        currentStock,
        klineData,
        orderBook,
        marketStatus,
        isPolling,
        switchStock,
        startPolling,
        stopPolling,
        searchAndAddStock,
        updateHolding,
        removeStock,
        ...portfolio,
    }
}
