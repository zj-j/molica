// src/services/stockApi.js

const jsonp = (url) => {
    return new Promise((resolve, reject) => {
        const callbackName =
            "jsonp_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
        const script = document.createElement("script");
        const separator = url.includes("?") ? "&" : "?";
        script.src = `${url}${separator}cb=${callbackName}`;
        window[callbackName] = (data) => {
            cleanup();
            resolve(data);
        };
        script.onerror = () => {
            cleanup();
            reject(new Error(`JSONP Error: ${url}`));
        };
        const cleanup = () => {
            if (window[callbackName])
                try {
                    delete window[callbackName];
                } catch (e) {
                    /* ignore */
                }
            if (document.body.contains(script))
                document.body.removeChild(script);
        };
        document.body.appendChild(script);
    });
};

export const getSecId = (code) => {
    if (!code) return "0.000001";
    // 简单判断市场：6开头为沪市(1), 0/3开头为深市(0), 4/8开头为北交所(0)
    // 东方财富 secid 规则: 1.600xxx (沪), 0.00xxxx / 0.30xxxx (深/创), 0.8xxxxx / 0.4xxxxx (北)
    const strCode = code.toString();
    const market = strCode.startsWith("6") ? "1" : "0";
    return `${market}.${strCode}`;
};

export const fetchStockName = async (code) => {
    // 兼容北交所 (bj), 沪市 (sh), 深市 (sz)
    let prefix = "sz";
    if (code.startsWith("6")) prefix = "sh";
    else if (code.startsWith("4") || code.startsWith("8")) prefix = "bj";

    const symbol = prefix + code;
    const url = `https://hq.sinajs.cn/list=${symbol}`;
    return new Promise((resolve) => {
        const script = document.createElement("script");
        script.src = url;
        // 关键修复：设置 charset 避免乱码
        script.charset = "gb2312";
        script.onload = () => {
            const v = `hq_str_${symbol}`;
            if (window[v]) {
                const info = window[v].split(",");
                resolve(info.length > 1 ? info[0] : "未知");
            } else {
                resolve("未知");
            }
            document.body.removeChild(script);
        };
        script.onerror = () => {
            document.body.removeChild(script);
            resolve("加载失败");
        };
        document.body.appendChild(script);
    });
};

export const fetchKlineData = async (code, period = "day") => {
    const secId = getSecId(code);
    let klt = 101; // day
    if (period === "week") klt = 102;
    if (period === "month") klt = 103;

    const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secId}&fields1=f1&fields2=f51,f52,f53,f54,f55,f56,f57&klt=${klt}&fqt=1&end=20500101&lmt=300`;
    try {
        const res = await jsonp(url);
        if (res?.data?.klines) {
            return res.data.klines.map((item) => {
                const arr = item.split(",");
                return [
                    arr[0],
                    parseFloat(arr[1]),
                    parseFloat(arr[2]),
                    parseFloat(arr[3]),
                    parseFloat(arr[4]),
                    parseFloat(arr[5]),
                ];
            });
        }
        return [];
    } catch (e) {
        return [];
    }
};

// Deprecated: Alias for backward compatibility if needed, but better to replace usage
export const fetchDailyData = (code) => fetchKlineData(code, "day");

// 获取当天实时分时 (Trends)
export const fetchMinData = async (code) => {
    const secId = getSecId(code);
    // fields: f51(时间), f53(价格), f58(均价), f56(成交量)
    // 东方财富API返回顺序是按字段ID排序的: f51, f53, f56, f58
    // arr[0]: f51 (Time)
    // arr[1]: f53 (Price)
    // arr[2]: f56 (Vol)
    // arr[3]: f58 (Avg)
    // Expanded fields1 to ensure prePrice/preClose (f17 or others) is returned
    const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secId}&fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13,f17&fields2=f51,f53,f58,f56&ndays=1`;
    try {
        const res = await jsonp(url);
        if (!res?.data?.trends) return { data: [], prePrice: 0 };
        // API returns prePrice or preClose. Both are fine.
        const prePrice = res.data.prePrice || res.data.preClose;
        const minData = res.data.trends.map((item) => {
            const arr = item.split(",");
            return {
                time: arr[0],
                price: parseFloat(arr[1]),
                avg: parseFloat(arr[3]), // f58 is at index 3
                vol: parseFloat(arr[2]), // f56 is at index 2
            };
        });
        return { data: minData, prePrice, isHistory: false };
    } catch (e) {
        return { data: [], prePrice: 0 };
    }
};

// ★★★ 新增：获取指定日期的历史分时 (通过1分钟K线模拟) ★★★
export const fetchHistoryMinData = async (code, dateStr) => {
    // dateStr format: YYYYMMDD
    const secId = getSecId(code);
    // klt=1 (1分钟K线), beg=date, end=date
    const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secId}&fields1=f1&fields2=f51,f52,f53,f54,f55,f56,f57&klt=1&fqt=1&beg=${dateStr}&end=${dateStr}`;

    try {
        const res = await jsonp(url);
        if (!res?.data?.klines || res.data.klines.length === 0)
            return { data: [], prePrice: 0, isHistory: true };

        // 历史K线里没有直接的“昨收价”(PreClose)，我们需要取第一分钟的开盘价作为近似参考，
        // 或者更严谨的做法是取前一天的收盘价（这里简化处理，取当日均价或首笔价格作为参考轴）
        // KLine Item: [date time, open, close, high, low, vol, turnover]
        // 2023-10-20 09:31, ...

        const minData = res.data.klines.map((item) => {
            const arr = item.split(",");
            const fullTime = arr[0]; // "2023-10-20 09:31"
            const time = fullTime.split(" ")[1];
            const close = parseFloat(arr[2]); // 收盘价作为分时价
            const vol = parseFloat(arr[5]);
            // 历史1分钟K线没有均价线数据，我们可以计算 VWAP，或者为了性能直接忽略均价线
            return { time: time, price: close, avg: null, vol: vol };
        });

        // 估算一个 PreClose 用于画图的中轴线
        const firstOpen = parseFloat(res.data.klines[0].split(",")[1]);

        return { data: minData, prePrice: firstOpen, isHistory: true };
    } catch (e) {
        return { data: [], prePrice: 0, isHistory: true };
    }
};

// 获取五档行情盘口 (Order Book)
export const fetchOrderBook = async (code) => {
    const secId = getSecId(code);
    // fields:
    // 买1-5价: f19, f17, f15, f13, f11
    // 买1-5量: f20, f18, f16, f14, f12
    // 卖1-5价: f39, f37, f35, f33, f31
    // 卖1-5量: f40, f38, f36, f34, f32
    // 现价: f43
    const url = `https://push2.eastmoney.com/api/qt/stock/get?secid=${secId}&invt=2&fltt=2&fields=f19,f20,f17,f18,f15,f16,f13,f14,f11,f12,f39,f40,f37,f38,f35,f36,f33,f34,f31,f32,f43`;

    try {
        const res = await jsonp(url);
        const d = res?.data;
        if (!d) return null;

        const parseP = (v) => (v === "-" ? 0 : parseFloat(v));
        const parseV = (v) => (v === "-" ? 0 : parseInt(v)); // 手数

        return {
            price: parseP(d.f43),
            bids: [
                { p: parseP(d.f19), v: parseV(d.f20) }, // 买1
                { p: parseP(d.f17), v: parseV(d.f18) },
                { p: parseP(d.f15), v: parseV(d.f16) },
                { p: parseP(d.f13), v: parseV(d.f14) },
                { p: parseP(d.f11), v: parseV(d.f12) }, // 买5
            ],
            asks: [
                { p: parseP(d.f39), v: parseV(d.f40) }, // 卖1
                { p: parseP(d.f37), v: parseV(d.f38) },
                { p: parseP(d.f35), v: parseV(d.f36) },
                { p: parseP(d.f33), v: parseV(d.f34) },
                { p: parseP(d.f31), v: parseV(d.f32) }, // 卖5 (Wait, order usually inverted for display, but API fields are specific. Let's assume standard Ask1->Ask5 order)
            ],
        };
    } catch (e) {
        return null;
    }
};

export const fetchStockNews = async (code) => {
    const secId = getSecId(code);
    const url = `https://push2.eastmoney.com/api/qt/stock/getnews?secid=${secId}&lmt=10&klt=101&fqt=1`;
    try {
        const res = await jsonp(url);
        if (res?.data?.news) {
            return res.data.news.map((item) => ({
                title: item.title,
                url:
                    item.url ||
                    `https://wap.eastmoney.com/quote/stock/${secId}.html`,
                date: item.showTime,
                source: item.source || "东财",
                type: "个股",
            }));
        }
        return [];
    } catch (e) {
        return [];
    }
};

export const fetchStockConcepts = async (code) => {
    const secId = getSecId(code);
    const url = `https://push2.eastmoney.com/api/qt/slist/get?secid=${secId}&spt=1&fltt=2&fields=f14&fqt=1`;
    try {
        const res = await jsonp(url);
        if (res?.data?.diff)
            return res.data.diff.map((item) => item.f14).slice(0, 8);
        return [];
    } catch (e) {
        return [];
    }
};

// ★★★ 新增：获取全球主要指数 (美股/港股) 用于外围联动分析 ★★★
export const fetchGlobalIndices = async () => {
    // gb_ixic: 纳斯达克, gb_dji: 道琼斯, gb_inx: 标普500, rt_hkHSI: 恒生指数
    const codes = "gb_ixic,gb_dji,gb_inx";
    const url = `https://hq.sinajs.cn/list=${codes}`;
    return new Promise((resolve) => {
        const script = document.createElement("script");
        script.src = url;
        script.charset = "gb2312";
        script.onload = () => {
            const indices = [];
            // 解析: var hq_str_gb_ixic="Nasdaq,14154.02,2.05,2023-11-20...";
            // Sina 美股格式: name, price, changePercent, time, ... (注意: changePercent直接是百分比还是数额需确认)
            // 实测 Sina 美股接口返回: "纳斯达克,19700.50,1.20,2025-02-06..." (Name, Price, Change%, Date...)
            const map = {
                gb_ixic: "纳斯达克",
                gb_dji: "道琼斯",
                gb_inx: "标普500",
            };

            for (const key of Object.keys(map)) {
                const v = `hq_str_${key}`;
                if (window[v]) {
                    const info = window[v].split(",");
                    if (info.length > 2) {
                        indices.push({
                            name: map[key],
                            code: key,
                            price: parseFloat(info[1]),
                            changePercent: parseFloat(info[2]), // Sina usually returns % directly for gb_
                        });
                    }
                }
            }
            resolve(indices);
            document.body.removeChild(script);
        };
        script.onerror = () => {
            document.body.removeChild(script);
            resolve([]);
        };
        document.body.appendChild(script);
    });
};

// ★★★ 新增：股票模糊搜索 (支持拼音/代码/中文) ★★★
export const searchStocks = (query) => {
    const url = `https://suggest3.sinajs.cn/suggest/type=&key=${encodeURIComponent(
        query,
    )}`;
    return new Promise((resolve) => {
        const callbackName = `suggestdata_${Date.now()}`;
        const script = document.createElement("script");
        script.src = `${url}&name=${callbackName}`;
        script.charset = "gb2312";

        window[callbackName] = "";

        script.onload = () => {
            const resultStr = window[callbackName];
            document.body.removeChild(script);
            try {
                delete window[callbackName];
            } catch (e) {
                /* ignore */
            }

            if (!resultStr) {
                resolve([]);
                return;
            }

            // 解析结果: "贵州茅台,11,600519,sh600519,贵州茅台,,...;..."
            const results = [];
            const items = resultStr.split(";");
            for (const item of items) {
                if (!item) continue;
                const parts = item.split(",");
                // 过滤掉非A股/主要指数? type 11=A股, 12=B股, 31=港股, 41=美股, 81=基金...
                // 这里暂时不过滤，全量返回，取前几个
                if (parts.length > 4) {
                    results.push({
                        name: parts[4],
                        code: parts[2],
                        symbol: parts[3],
                        market: parts[3].substr(0, 2), // sh/sz
                    });
                }
            }
            resolve(results);
        };

        script.onerror = () => {
            if (document.body.contains(script))
                document.body.removeChild(script);
            resolve([]);
        };

        document.body.appendChild(script);
    });
};

// ★★★ 新增：获取股票基本面详情 (PE, PB, ROE, 市值等) 用于AI分析 ★★★
export const fetchStockDetails = async (code) => {
    const secId = getSecId(code);
    // f57:Code, f58:Name, f162:PE(TTM), f167:PB, f173:ROE, f116:TotalCap, f117:CirculatingCap, f105:NetProfit
    const url = `https://push2.eastmoney.com/api/qt/stock/get?secid=${secId}&fields=f57,f58,f162,f167,f173,f116,f117,f105`;
    try {
        const res = await jsonp(url);
        if (res?.data) {
            const d = res.data;
            return {
                pe: d.f162 ? d.f162 / 100 : "-",
                pb: d.f167 ? d.f167 / 100 : "-",
                roe: d.f173 ? d.f173 / 100 : "-", // ROE usually comes as raw percentage e.g. 24.64
                marketCap: d.f116
                    ? (d.f116 / 100000000).toFixed(2) + "亿"
                    : "-",
                totalMarketCap: d.f117
                    ? (d.f117 / 100000000).toFixed(2) + "亿"
                    : "-",
            };
        }
        return {};
    } catch (e) {
        return {};
    }
};

// ★★★ 新增：获取大盘指数行情 (上证、深证、创业板) 用于判断市场水位 ★★★
export const fetchMarketIndices = async () => {
    // 1.000001: 上证指数, 0.399001: 深证成指, 0.399006: 创业板指
    const url = `https://push2.eastmoney.com/api/qt/ulist/get?secids=1.000001,0.399001,0.399006&fields=f12,f14,f2,f3,f4`;
    try {
        const res = await jsonp(url);
        if (res?.data?.diff) {
            return res.data.diff.map((item) => ({
                name: item.f14,
                code: item.f12,
                price: item.f2,
                changePercent: item.f3 / 100, // api returns 123 for 1.23%
            }));
        }
        return [];
    } catch (e) {
        return [];
    }
};
