import { ref, watch } from "vue";
import {
    fetchMinData,
    fetchKlineData,
    searchStocks,
    fetchOrderBook,
} from "@/services/stockApi";

/**
 * useMarketData
 * 负责数据的获取、轮询和标准化，充当 ViewModel 层
 */
export function useMarketData() {
    // 4. Persistence: Load from localStorage or use default
    const savedWatchlist = localStorage.getItem("molica_watchlist");
    const savedHoldings = localStorage.getItem("molica_holdings");

    const watchlist = ref(
        savedWatchlist
            ? JSON.parse(savedWatchlist)
            : [
                  {
                      code: "002131",
                      name: "利欧股份",
                      price: 2.33,
                      preClose: 2.25,
                  },
                  {
                      code: "600519",
                      name: "贵州茅台",
                      price: 1750.0,
                      preClose: 1740.0,
                  },
                  {
                      code: "300750",
                      name: "宁德时代",
                      price: 220.5,
                      preClose: 215.0,
                  },
              ],
    );

    const holdings = ref(
        savedHoldings
            ? JSON.parse(savedHoldings)
            : [
                  {
                      code: "002131",
                      name: "利欧股份",
                      price: 2.33,
                      preClose: 2.25,
                      cost: 2.1,
                      amount: 10000,
                  },
                  {
                      code: "601138",
                      name: "工业富联",
                      price: 22.5,
                      preClose: 21.8,
                      cost: 24.0,
                      amount: 2000,
                  },
              ],
    );

    // Persistence: Watch and Save
    watch(
        watchlist,
        (newVal) => {
            localStorage.setItem("molica_watchlist", JSON.stringify(newVal));
        },
        { deep: true },
    );

    watch(
        holdings,
        (newVal) => {
            localStorage.setItem("molica_holdings", JSON.stringify(newVal));
        },
        { deep: true },
    );

    const currentCode = ref("");
    const currentPeriod = ref("min"); // 当前周期
    const currentStock = ref(null);
    const klineData = ref([]); // 统一存储当前图表数据
    const orderBook = ref(null); // 五档行情
    const marketStatus = ref("CLOSED"); // CLOSED, PRE, TRADING, BREAK
    const isPolling = ref(false);
    let pollTimer = null;
    let lastDataSignature = null; // Performance: Deduplication signature

    // 初始化
    const initMockData = () => {
        // 如果有缓存或API，这里加载
    };

    // 切换股票或周期
    const switchStock = async (
        code = currentCode.value,
        period = currentPeriod.value,
    ) => {
        currentCode.value = code;
        currentPeriod.value = period; // 更新周期状态

        const stock = [...watchlist.value, ...holdings.value].find(
            (s) => s.code === code,
        );
        if (stock) {
            currentStock.value = stock;
        } else {
            // 如果不在列表里，构建临时对象
            if (!currentStock.value || currentStock.value.code !== code) {
                currentStock.value = {
                    code,
                    name: "Loading...",
                    price: 0,
                    preClose: 0,
                };
            }
        }
        lastDataSignature = null; // Reset signature on switch
        await updateData();
    };

    const updateData = async () => {
        if (!currentCode.value) return;

        try {
            // Always Fetch Order Book (Real-time)
            const book = await fetchOrderBook(currentCode.value);
            if (book) {
                orderBook.value = book;
                // Also update current price immediately from book if available
                if (currentStock.value && book.price > 0) {
                    currentStock.value.price = book.price;
                }
            }

            if (currentPeriod.value === "min") {
                // 1. 获取分时数据
                const { data, prePrice } = await fetchMinData(
                    currentCode.value,
                );

                // Performance Optimization: Deduplication
                const lastBar = data.length > 0 ? data[data.length - 1] : null;
                const newSignature = `MIN|${prePrice}|${data.length}|${
                    lastBar
                        ? lastBar.time + "_" + lastBar.vol + "_" + lastBar.price
                        : "empty"
                }`;

                if (newSignature === lastDataSignature) return;
                lastDataSignature = newSignature;

                if (currentStock.value) {
                    currentStock.value.preClose = prePrice;
                    if (data.length > 0) {
                        currentStock.value.price = data[data.length - 1].price;
                    }
                }

                // Transform: [time, open, close, low, high, vol, avg]
                klineData.value = data.map((item) => [
                    item.time,
                    item.price, // open
                    item.price, // close
                    item.price, // low
                    item.price, // high
                    item.vol,
                    item.avg, // index 6
                ]);
            } else {
                // 2. 获取 K线数据 (日/周/月)
                const data = await fetchKlineData(
                    currentCode.value,
                    currentPeriod.value,
                );

                // Performance Optimization: Deduplication
                const lastBar = data.length > 0 ? data[data.length - 1] : null;
                // data item: [date, open, close, high, low, vol]
                const newSignature = `KLINE|${currentPeriod.value}|${
                    data.length
                }|${lastBar ? lastBar[0] + "_" + lastBar[2] : "empty"}`;

                if (newSignature === lastDataSignature) return;
                lastDataSignature = newSignature;

                if (data.length > 0) {
                    const lastBar = data[data.length - 1];
                    if (currentStock.value) {
                        currentStock.value.price = lastBar[2]; // close
                    }
                }

                // Standardize: [time, open, close, low, high, vol]
                klineData.value = data.map((d) => [
                    d[0], // time
                    d[1], // open
                    d[2], // close
                    d[4], // low (from index 4)
                    d[3], // high (from index 3)
                    d[5], // vol
                ]);
            }
        } catch (e) {
            console.error("Fetch Data Failed:", e);
        }
    };

    const checkMarketStatus = () => {
        const now = new Date();
        const day = now.getDay();
        if (day === 0 || day === 6) return "CLOSED"; // 周末

        const hours = now.getHours();
        const minutes = now.getMinutes();
        const t = hours * 100 + minutes;

        if (t >= 915 && t < 930) return "PRE"; // 集合竞价
        if (t >= 930 && t < 1130) return "TRADING"; // 早盘
        if (t >= 1130 && t < 1300) return "BREAK"; // 午休
        if (t >= 1300 && t < 1500) return "TRADING"; // 午盘
        return "CLOSED";
    };

    const startPolling = () => {
        if (isPolling.value) return;
        isPolling.value = true;

        const loop = async () => {
            if (!isPolling.value) return;

            // 1. Check Status
            marketStatus.value = checkMarketStatus();

            // 2. Fetch Data
            try {
                await updateData();
            } catch (e) {
                console.error("Polling error:", e);
            }

            // 3. Schedule next run based on status
            if (!isPolling.value) return;

            let interval = 10000;
            const s = marketStatus.value;
            if (s === "TRADING" || s === "PRE") {
                interval = 1000; // ★ Ultra-Fast Polling (1s) during active market
            } else if (s === "BREAK") {
                interval = 60000; // 午休 (1min)
            } else {
                interval = 30000; // 休市 (30s)
            }

            pollTimer = setTimeout(loop, interval);
        };

        loop();
    };

    const searchAndAddStock = async (query) => {
        if (!query) return null;

        // 尝试模糊搜索
        const results = await searchStocks(query);
        if (results.length === 0) return null;

        // 默认取第一个匹配项 (最相关)
        // 也可以优化逻辑：如果 query 是 6 位数字，优先找完全匹配的
        const target = results[0];
        const code = target.code;

        // 查重
        const exists = [...watchlist.value, ...holdings.value].find(
            (s) => s.code === code,
        );
        if (exists) return exists;

        const newStock = {
            code,
            name: target.name,
            price: 0,
            preClose: 0,
        };
        watchlist.value.unshift(newStock);
        return newStock;
    };

    // New: Update or Add to Holdings
    const updateHolding = (code, cost, amount) => {
        const index = holdings.value.findIndex((h) => h.code === code);
        if (index >= 0) {
            // Update existing
            holdings.value[index].cost = parseFloat(cost);
            holdings.value[index].amount = parseInt(amount);
        } else {
            // Add new from watchlist or current
            const stock =
                watchlist.value.find((s) => s.code === code) ||
                currentStock.value;
            if (stock && stock.code === code) {
                holdings.value.push({
                    ...stock,
                    cost: parseFloat(cost),
                    amount: parseInt(amount),
                });
            }
        }
    };

    const removeStock = (code, listType) => {
        if (listType === "watchlist") {
            watchlist.value = watchlist.value.filter((s) => s.code !== code);
        } else if (listType === "holdings") {
            holdings.value = holdings.value.filter((s) => s.code !== code);
        }
    };

    const stopPolling = () => {
        isPolling.value = false;
        if (pollTimer) clearTimeout(pollTimer);
    };

    return {
        watchlist,
        holdings,
        currentCode,
        currentStock,
        klineData,
        orderBook, // Exported
        marketStatus,
        isPolling,
        initMockData,
        switchStock,
        startPolling,
        stopPolling,
        searchAndAddStock,
        updateHolding,
        removeStock,
    };
}
