// src/services/stockApi.js

const JSONP_TIMEOUT = 8000 // 8s 超时
const JSONP_RETRIES = 2 // 失败重试次数
const MAX_SEARCH_RESULTS = 20

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

const stripHtml = (html) => {
    const doc = new DOMParser().parseFromString(html || '', 'text/html')
    return doc.body.textContent || ''
}

// 股票代码校验：仅允许纯数字，6位A股或特殊指数格式
const VALID_STOCK_CODE = /^\d{6}$/
const validateCode = (code) => {
    const str = String(code || '').trim()
    if (!VALID_STOCK_CODE.test(str)) {
        console.warn(`[stockApi] 无效股票代码: ${str}`)
        return null
    }
    return str
}

const jsonpOnce = (url) => {
    return new Promise((resolve, reject) => {
        const callbackName =
            "jsonp_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
        const script = document.createElement("script");
        const separator = url.includes("?") ? "&" : "?";
        script.src = `${url}${separator}cb=${callbackName}`;

        let settled = false
        const cleanup = () => {
            settled = true
            clearTimeout(timer)
            try { delete window[callbackName] } catch (e) { /* ignore */ }
            if (document.body.contains(script)) document.body.removeChild(script)
        }

        const timer = setTimeout(() => {
            if (!settled) {
                cleanup()
                reject(new Error(`JSONP Timeout: ${url}`))
            }
        }, JSONP_TIMEOUT)

        window[callbackName] = (data) => {
            cleanup();
            resolve(data);
        };
        script.onerror = () => {
            cleanup();
            reject(new Error(`JSONP Error: ${url}`));
        };
        document.body.appendChild(script);
    });
};

const jsonp = async (url, retries = JSONP_RETRIES) => {
    for (let i = 0; i <= retries; i++) {
        try {
            return await jsonpOnce(url)
        } catch (e) {
            if (i === retries) throw e
            await new Promise(r => setTimeout(r, 500 * (i + 1)))
        }
    }
};

// 带超时的 script 加载辅助（用于 Sina 接口）
const loadScript = (url, charset = 'gb2312') => {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = url
        script.charset = charset
        let settled = false
        const cleanup = () => {
            settled = true
            clearTimeout(timer)
            if (document.body.contains(script)) document.body.removeChild(script)
        }
        const timer = setTimeout(() => {
            if (!settled) { cleanup(); reject(new Error(`Script Timeout: ${url}`)) }
        }, JSONP_TIMEOUT)
        script.onload = () => { cleanup(); resolve() }
        script.onerror = () => { cleanup(); reject(new Error(`Script Error: ${url}`)) }
        document.body.appendChild(script)
    })
}


const getSecId = (code) => {
    if (!code) return "0.000001";
    const strCode = validateCode(code)
    if (!strCode) return null
    // 简单判断市场：6开头为沪市(1), 0/3开头为深市(0), 4/8开头为北交所(0)
    const market = strCode.startsWith("6") ? "1" : "0";
    return `${market}.${strCode}`;
};

export const fetchStockName = async (code) => {
    const safeCode = validateCode(code)
    if (!safeCode) return "无效代码"
    let prefix = "sz";
    if (safeCode.startsWith("6")) prefix = "sh";
    else if (safeCode.startsWith("4") || safeCode.startsWith("8")) prefix = "bj";
    const symbol = prefix + safeCode;
    const url = `https://hq.sinajs.cn/list=${symbol}`;
    try {
        await loadScript(url)
        const v = `hq_str_${symbol}`;
        if (window[v]) {
            const info = window[v].split(",");
            return info.length > 1 ? info[0] : "未知";
        }
        return "未知";
    } catch {
        return "加载失败";
    }
};

export const fetchKlineData = async (code, period = "day") => {
    const secId = getSecId(code);
    if (!secId) return [];
    let klt = 101; // day
    if (period === "week") klt = 102;
    if (period === "month") klt = 103;

    const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secId}&fields1=f1&fields2=f51,f52,f53,f54,f55,f56,f57&klt=${klt}&fqt=1&end=20500101&lmt=300`;
    try {
        const res = await jsonp(url);
        if (isObject(res) && isObject(res.data) && Array.isArray(res.data.klines)) {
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
    if (!secId) return { data: [], prePrice: 0 };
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
        if (!isObject(res) || !isObject(res.data) || !Array.isArray(res.data.trends)) return { data: [], prePrice: 0 };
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
    const secId = getSecId(code);
    if (!secId) return { data: [], prePrice: 0, isHistory: true };
    // klt=1 (1分钟K线), beg=date, end=date
    const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secId}&fields1=f1&fields2=f51,f52,f53,f54,f55,f56,f57&klt=1&fqt=1&beg=${dateStr}&end=${dateStr}`;

    try {
        const res = await jsonp(url);
        if (!isObject(res) || !isObject(res.data) || !Array.isArray(res.data.klines) || res.data.klines.length === 0)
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

/**
 * 批量获取多只股票实时行情（现价、昨收）
 * @param {string[]} codes - 股票代码数组
 * @returns {Promise<Object>} { code: { price, preClose } }
 */
export const fetchBatchQuotes = async (codes) => {
    if (!codes || codes.length === 0) return {};
    const validCodes = codes.map(c => validateCode(c)).filter(Boolean)
    if (validCodes.length === 0) return {}
    const secIds = validCodes.map((c) => getSecId(c)).join(",");
    // f2=现价, f18=昨收
    const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&invt=2&fields=f2,f12,f14,f18&secids=${secIds}`;
    try {
        const res = await jsonp(url);
        const list = isObject(res) && isObject(res.data) ? res.data.diff : null;
        if (!Array.isArray(list)) return {};
        const result = {};
        for (const item of list) {
            const code = item.f12;
            if (code) {
                result[code] = {
                    price: parseFloat(item.f2) || 0,
                    preClose: parseFloat(item.f18) || 0,
                    name: item.f14 || '',
                };
            }
        }
        return result;
    } catch (e) {
        console.warn("fetchBatchQuotes error:", e);
        return {};
    }
};

// 获取五档行情盘口 (Order Book)
export const fetchOrderBook = async (code) => {
    const secId = getSecId(code);
    if (!secId) return null;
    // fields:
    // 买1-5价: f19, f17, f15, f13, f11
    // 买1-5量: f20, f18, f16, f14, f12
    // 卖1-5价: f39, f37, f35, f33, f31
    // 卖1-5量: f40, f38, f36, f34, f32
    // 现价: f43
    const url = `https://push2.eastmoney.com/api/qt/stock/get?secid=${secId}&invt=2&fltt=2&fields=f19,f20,f17,f18,f15,f16,f13,f14,f11,f12,f39,f40,f37,f38,f35,f36,f33,f34,f31,f32,f43`;

    try {
        const res = await jsonp(url);
        const d = isObject(res) && isObject(res.data) ? res.data : null;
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
    if (!secId) return [];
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
    if (!secId) return [];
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

// ★★★ 新增：获取全球主要指数 (美股) 用于外围联动分析 ★★★
export const fetchGlobalIndices = async () => {
    // 东方财富全球指数 secid: 100.DJIA, 100.IXIC, 100.INX
    const items = [
        { secid: '100.DJIA', name: '道琼斯' },
        { secid: '100.IXIC', name: '纳斯达克' },
        { secid: '100.INX', name: '标普500' },
    ];
    const indices = [];
    for (const item of items) {
        try {
            const url = `https://push2.eastmoney.com/api/qt/stock/get?secid=${item.secid}&fields=f57,f58,f43,f170`;
            const res = await jsonp(url);
            if (res?.data) {
                const d = res.data;
                indices.push({
                    name: item.name,
                    code: d.f57 || item.secid,
                    price: (parseFloat(d.f43) || 0) / 100,
                    changePercent: (parseFloat(d.f170) || 0) / 100,
                });
            }
        } catch (e) {
            console.warn(`fetchGlobalIndices ${item.name} failed:`, e);
        }
    }
    return indices;
};

// ★★★ 新增：股票模糊搜索 (支持拼音/代码/中文) ★★★
export const searchStocks = (query) => {
    const safeQuery = String(query || '').trim().slice(0, 20)
    if (!safeQuery) return Promise.resolve([])
    const url = `https://suggest3.sinajs.cn/suggest/type=&key=${encodeURIComponent(safeQuery)}`;
    const callbackName = `suggestdata_${Date.now()}`;
    const scriptUrl = `${url}&name=${callbackName}`;
    return new Promise((resolve) => {
        loadScript(scriptUrl).then(() => {
            const resultStr = window[callbackName];
            try { delete window[callbackName] } catch (e) { /* ignore */ }
            if (!resultStr || typeof resultStr !== 'string') { resolve([]); return; }
            const results = [];
            const items = resultStr.split(";");
            for (const item of items) {
                if (!item || results.length >= MAX_SEARCH_RESULTS) break;
                const parts = item.split(",");
                if (parts.length > 4 && VALID_STOCK_CODE.test(parts[2])) {
                    results.push({
                        name: parts[4],
                        code: parts[2],
                        symbol: parts[3],
                        market: parts[3].substr(0, 2),
                    });
                }
            }
            resolve(results);
        }).catch(() => {
            try { delete window[callbackName] } catch (e) { /* ignore */ }
            resolve([]);
        });
    });
};

// ★★★ 新增：获取股票基本面详情 (PE, PB, ROE, 市值等) 用于AI分析 ★★★
export const fetchStockDetails = async (code) => {
    const secId = getSecId(code);
    if (!secId) return {};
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

// ★★★ 获取大盘指数行情（全面版，带分组）★★★
export const fetchMarketIndices = async () => {
    // --- 第一批：ulist.np 批量查询（A股/港股/海外主要指数）---
    const groups = [
        { title: '中国指数', secids: [
            '1.000001',   // 上证指数
            '0.399001',   // 深证成指
            '0.399006',   // 创业板指
            '1.000510',   // 中证A500
            '1.000985',   // 中证全指
        ]},
        { title: '大盘指数', secids: [
            '1.000300',   // 沪深300
            '1.000905',   // 中证500
            '1.000852',   // 中证1000
            '2.932000',   // 中证2000
        ]},
        { title: '50指数', secids: [
            '1.000016',   // 上证50
            '0.399673',   // 创业板50
            '0.899050',   // 北证50
            '1.000688',   // 科创50
            '0.399850',   // 深证50
        ]},
        { title: '港股指数', secids: [
            '100.HSI',      // 恒生指数
        ]},
        { title: '汇率期货', secids: [
            '124.HSTECHF',  // 恒生科技指数期货
        ]},
        { title: '海外指数', secids: [
            '100.NDX',      // 纳斯达克100
            '100.SPX',      // 标普500
            '100.N225',     // 日经225
            '100.KS11',     // 韩国KOSPI
            '100.VNINDEX',  // 越南胡志明
            '100.SENSEX',   // 印度孟买SENSEX
        ]},
    ];

    const allSecids = groups.flatMap(g => g.secids).join(',');
    const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&invt=2&secids=${allSecids}&fields=f12,f13,f14,f2,f3`;

    // --- 第二批：stock/get 逐个查询（ulist 不支持的品种）---
    const extraItems = [
        // 大盘指数补充
        { group: '大盘指数', secid: '0.399808', fallbackName: '微盘股' },
        { group: '大盘指数', secid: '1.931643', fallbackName: '科创100' },
        // 50指数补充
        { group: '50指数', secid: '100.XIN9', fallbackName: '富时中国A50' },
        // 港股指数补充
        { group: '港股指数', secid: '100.HSTECH', fallbackName: '恒生科技指数' },
        { group: '港股指数', secid: '100.HSIII', fallbackName: '中国互联网30' },
        { group: '港股指数', secid: '100.HSHCI', fallbackName: '恒生医疗保健' },
        // 汇率期货补充
        { group: '汇率期货', secid: '120.USDCNH', fallbackName: '美元兑离岸人民币' },
        { group: '汇率期货', secid: '103.CN00Y', fallbackName: 'A50期指当月连续' },
        { group: '汇率期货', secid: '101.NQmain', fallbackName: '纳斯达克期货' },
        { group: '汇率期货', secid: '113.AU9999', fallbackName: '黄金9999' },
        { group: '汇率期货', secid: '101.XAUUSD', fallbackName: '黄金/美元' },
    ];

    try {
        const res = await jsonp(url);
        // 建立 secid -> item 映射
        const map = {};
        if (res?.data?.diff) {
            for (const item of res.data.diff) {
                const key = `${item.f13}.${item.f12}`;
                map[key] = {
                    name: item.f14,
                    code: item.f12,
                    price: item.f2,
                    changePercent: item.f3,
                };
            }
        }

        // 串行查询补充品种，每个间隔 300ms 避免限流
        const extraResults = [];
        for (const ex of extraItems) {
            try {
                const eUrl = `https://push2.eastmoney.com/api/qt/stock/get?secid=${ex.secid}&fields=f57,f58,f43,f170`;
                const eRes = await jsonp(eUrl, 1); // 最多重试1次
                if (eRes?.data && eRes.data.f43) {
                    extraResults.push({
                        group: ex.group,
                        item: {
                            name: eRes.data.f58 || ex.fallbackName,
                            code: eRes.data.f57 || ex.secid,
                            price: (parseFloat(eRes.data.f43) || 0) / 100,
                            changePercent: (parseFloat(eRes.data.f170) || 0) / 100,
                        }
                    });
                }
            } catch { /* skip */ }
            await new Promise(r => setTimeout(r, 300));
        }

        // 按分组组装结果
        const result = groups.map(g => ({
            title: g.title,
            items: g.secids.map(sid => map[sid]).filter(Boolean),
        }));

        // 合并补充数据到对应分组
        for (const r of extraResults) {
            const target = result.find(g => g.title === r.group);
            if (target) {
                target.items.push(r.item);
            }
        }

        return result.filter(g => g.items.length > 0);
    } catch (e) {
        console.error('[fetchMarketIndices] error:', e);
        return [];
    }
};

// ★★★ 新增：获取宏观财经要闻（财联社电报快讯，通过本地代理）★★★
// 获取个股公告
export const fetchStockAnnouncements = async (code) => {
    const safeCode = validateCode(code)
    if (!safeCode) return []
    // 东财个股公告接口：通过 stock_list + ann_type 过滤
    const ann_type = safeCode.startsWith('6') ? 'SHA' : 'SZA'
    const url = `https://np-anotice-stock.eastmoney.com/api/security/ann?client=web&page_size=10&page_index=1&stock_list=${safeCode}&ann_type=${ann_type}&sr=-1&columns=ALL`
    try {
        const res = await jsonp(url)
        if (res?.data?.list) {
            // 过滤：只保留 codes 中包含当前股票代码的公告
            const filtered = res.data.list.filter((item) => {
                if (!item.codes || !Array.isArray(item.codes)) return false
                return item.codes.some(c => String(c.stock_code) === safeCode || String(c.ann_code) === safeCode)
            })
            return filtered.map((item) => ({
                title: item.title || item.title_ch || '',
                date: item.notice_date?.substring(0, 16) || '',
                source: '公告',
                url: item.art_code
                    ? `https://data.eastmoney.com/notices/detail/${safeCode}/${item.art_code}.html`
                    : '',
                type: '公告',
            }))
        }
        return []
    } catch (e) {
        console.warn('[fetchStockAnnouncements] failed:', e)
        return []
    }
}

// 获取行业/板块相关新闻
export const fetchIndustryNews = async (code) => {
    const safeCode = validateCode(code)
    if (!safeCode) return []
    try {
        const concepts = await fetchStockConcepts(safeCode)
        if (!concepts || concepts.length === 0) return []
        const keyword = encodeURIComponent(concepts[0])
        const url = `https://search-api-web.eastmoney.com/search/jsonp?type=8014&pageindex=1&pagesize=10&keyword=${keyword}`
        const res = await jsonp(url)
        if (res?.IsSuccess && res?.Data?.length) {
            return res.Data.map((item) => ({
                title: stripHtml(item.Title),
                date: item.Date || '',
                source: item.MediaName || '东财',
                url: item.Url || '',
                type: '行业',
            }))
        }
        return []
    } catch (e) {
        console.warn('[fetchIndustryNews] failed:', e)
        return []
    }
}

export const fetchMacroNews = async () => {
    const url = `/api-cls/telegraph?rn=20`;
    try {
        const resp = await fetch(url);
        const res = await resp.json();
        if (res?.data?.roll_data) {
            return res.data.roll_data.slice(0, 15).map((item) => {
                const time = item.ctime ? new Date(item.ctime * 1000) : null;
                const dateStr = time
                    ? `${String(time.getMonth() + 1).padStart(2, '0')}-${String(time.getDate()).padStart(2, '0')} ${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`
                    : '';
                return {
                    title: item.title || '',
                    date: dateStr,
                    source: '财联社',
                    level: item.level || 'C',
                    url: item.shareurl || '',
                };
            });
        }
        return [];
    } catch (e) {
        console.warn('[fetchMacroNews] CLS proxy failed, fallback:', e);
        // Fallback: 东方财富公告接口（JSONP，无需代理）
        try {
            const fallbackUrl = `https://np-anotice-stock.eastmoney.com/api/security/ann?client=web&page_size=20&page_index=1&ann_type=SHA,SZA&f_node=0&s_node=0`;
            const res = await jsonp(fallbackUrl);
            if (res?.data?.list) {
                return res.data.list.slice(0, 15).map((item) => {
                    const stockName = item.codes?.[0]?.short_name || '';
                    const title = item.title || item.title_ch || '';
                    return {
                        title: stockName ? `${stockName}: ${title}` : title,
                        date: item.notice_date?.substring(0, 16) || '',
                        source: '公告',
                        level: 'C',
                    };
                });
            }
        } catch { /* ignore */ }
        return [];
    }
};

/**
 * 选股器：从东方财富拉取市场股票列表（带基本面数据）
 * @param {Object} params
 * @param {string} params.market - 'SH'|'SZ'|'' (全部)
 * @param {number} params.page - 页码（从1开始）
 * @param {number} params.pageSize - 每页条数
 * @param {string} params.sortField - 排序字段
 * @param {string} params.sortOrder - 'asc'|'desc'
 * @returns {Promise<{total, list}>}
 */
export const fetchScreenerList = async ({ market = '', page = 1, pageSize = 50, sortField = 'vol', sortOrder = 'desc' } = {}) => {
    let fs = 'm:0+t:6,m:0+t:80,m:1+t:2,m:1+t:23'
    if (market === 'SH') fs = 'm:1+t:2,m:1+t:23'
    else if (market === 'SZ') fs = 'm:0+t:6,m:0+t:80'

    const SORT_MAP = { code: 'f12', pe: 'f9', vol: 'f5', changePercent: 'f3', marketCap: 'f20', name: 'f14' }
    const fid = SORT_MAP[sortField] || 'f5'
    const order = sortOrder === 'asc' ? 'asc' : 'desc'

    const url = `https://push2.eastmoney.com/api/qt/clist/get?pn=${page}&pz=${pageSize}&po=${order === 'desc' ? 1 : 0}&np=1&fltt=2&invt=2&fid=${fid}&fs=${encodeURIComponent(fs)}&fields=f2,f3,f5,f9,f12,f14,f18,f20,f23`

    try {
        const resp = await fetch(url)
        const json = await resp.json()
        if (!isObject(json) || !isObject(json.data)) return { total: 0, list: [] }

        const total = json.data.total || 0
        const diff = json.data.diff
        if (!Array.isArray(diff)) return { total, list: [] }

        const list = diff.map(item => ({
            code: String(item.f12 || ''),
            name: stripHtml(String(item.f14 || '')),
            price: item.f2 > 0 ? item.f2 : 0,
            preClose: item.f18 > 0 ? item.f18 : 0,
            changePercent: item.f3 != null ? item.f3 : 0,
            vol: item.f5 || 0,
            pe: item.f9 > 0 ? item.f9 : null,
            pb: item.f23 > 0 ? item.f23 : null,
            marketCap: item.f20 > 0 ? item.f20 : 0,
        })).filter(s => s.code && /^\d{6}$/.test(s.code))

        return { total, list }
    } catch (e) {
        console.warn('[stockApi] fetchScreenerList failed:', e)
        return { total: 0, list: [] }
    }
};

/**
 * 获取东方财富行业板块列表
 * @returns {Promise<Array<{code, name}>>}
 */
export const fetchIndustryList = async () => {
    const url = 'https://push2.eastmoney.com/api/qt/clist/get?pn=1&pz=100&po=1&np=1&fltt=2&invt=2&fid=f3&fs=m:90+t:2&fields=f12,f14'
    try {
        const resp = await fetch(url)
        const json = await resp.json()
        if (!isObject(json) || !isObject(json.data) || !Array.isArray(json.data.diff)) return []
        return json.data.diff.map(item => ({
            code: String(item.f12 || ''),
            name: stripHtml(String(item.f14 || '')),
        })).filter(s => s.code)
    } catch (e) {
        console.warn('[stockApi] fetchIndustryList failed:', e)
        return []
    }
};

/**
 * 获取指定行业板块的成分股列表
 * @param {string} industryCode - 行业板块代码 (如 'BK0477')
 * @param {number} page
 * @param {number} pageSize
 * @returns {Promise<{total, list}>}
 */
export const fetchIndustryStocks = async (industryCode, page = 1, pageSize = 50) => {
    if (!industryCode) return { total: 0, list: [] }
    const url = `https://push2.eastmoney.com/api/qt/clist/get?pn=${page}&pz=${pageSize}&po=1&np=1&fltt=2&invt=2&fid=f5&fs=b:${industryCode}&fields=f2,f3,f5,f9,f12,f14,f18,f20,f23`
    try {
        const resp = await fetch(url)
        const json = await resp.json()
        if (!isObject(json) || !isObject(json.data)) return { total: 0, list: [] }
        const total = json.data.total || 0
        const diff = json.data.diff
        if (!Array.isArray(diff)) return { total, list: [] }
        const list = diff.map(item => ({
            code: String(item.f12 || ''),
            name: stripHtml(String(item.f14 || '')),
            price: item.f2 > 0 ? item.f2 : 0,
            preClose: item.f18 > 0 ? item.f18 : 0,
            changePercent: item.f3 != null ? item.f3 : 0,
            vol: item.f5 || 0,
            pe: item.f9 > 0 ? item.f9 : null,
            pb: item.f23 > 0 ? item.f23 : null,
            marketCap: item.f20 > 0 ? item.f20 : 0,
        })).filter(s => s.code && /^\d{6}$/.test(s.code))
        return { total, list }
    } catch (e) {
        console.warn('[stockApi] fetchIndustryStocks failed:', e)
        return { total: 0, list: [] }
    }
};
