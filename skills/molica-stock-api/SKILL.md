---
name: molica-stock-api
description: Stock data API patterns for molica (EastMoney + Sina JSONP)
version: 1.0.0
source: local-git-analysis
---

# Stock API Patterns (stockApi.js)

## Data Sources

| Source | Use Case | Protocol |
|--------|----------|----------|
| EastMoney `push2his.eastmoney.com` | K-line history, 1-min history | JSONP |
| EastMoney `push2.eastmoney.com` | Real-time trends, order book, news, fundamentals | JSONP |
| EastMoney `push2ex.eastmoney.com` | Macro news feed | JSONP |
| Sina `hq.sinajs.cn` | Stock name, global indices | Script inject |
| Sina `suggest3.sinajs.cn` | Stock fuzzy search | Script inject |

## JSONP Pattern

All EastMoney calls use a shared `jsonp()` helper:

```js
const jsonp = (url) => new Promise((resolve, reject) => {
    const callbackName = 'jsonp_' + Date.now() + '_' + Math.random();
    const script = document.createElement('script');
    script.src = `${url}&cb=${callbackName}`;
    window[callbackName] = (data) => { cleanup(); resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error(...)); };
    document.body.appendChild(script);
});
```

Always clean up: delete `window[callbackName]` and remove the script tag.

## secId Convention

EastMoney uses `market.code` format:

```js
// 6xxxxx → 沪市 → "1.6xxxxx"
// 0xxxxx / 3xxxxx → 深市 → "0.0xxxxx"
// 4xxxxx / 8xxxxx → 北交所 → "0.8xxxxx"
const secId = getSecId(code); // always use this helper
```

## Standardized Kline Format

All data returned to the app is normalized to:

```
[time, open, close, high, low, vol]
 [0]   [1]   [2]   [3]  [4]  [5]
```

Note: EastMoney raw kline order is `date,open,close,high,low,vol` — already matches.
Min-data is transformed in `useMarketData.js` to the same format.

## Available API Functions

```js
getSecId(code)                          // → "1.600519"
fetchStockName(code)                    // → "贵州茅台"
fetchKlineData(code, period)            // period: "day"|"week"|"month"
fetchMinData(code)                      // → { data, prePrice, isHistory }
fetchHistoryMinData(code, dateStr)      // dateStr: "YYYYMMDD"
fetchOrderBook(code)                    // → { price, bids[5], asks[5] }
fetchStockNews(code)                    // → [{ title, url, date, source }]
fetchStockConcepts(code)                // → string[] (up to 8 concepts)
fetchStockDetails(code)                 // → { pe, pb, roe, marketCap }
fetchMarketIndices()                    // → [{ name, code, price, changePercent }]
fetchGlobalIndices()                    // → [{ name, code, price, changePercent }]
fetchMacroNews()                        // → [{ title, date, source }]
searchStocks(query)                     // → [{ name, code, symbol, market }]
```

## Error Handling Convention

All functions catch errors silently and return empty defaults:

```js
try {
    const res = await jsonp(url);
    if (res?.data?.klines) { return ...; }
    return [];
} catch (e) {
    return []; // never throw
}
```

This keeps the UI resilient — always check for empty arrays/null before use.

## Charset Note

Sina APIs return GB2312 encoded data. Always set:

```js
script.charset = 'gb2312';
```
