---
name: molica-composables
description: Vue 3 composable patterns used in molica (useMarketData)
version: 1.0.0
source: local-git-analysis
---

# Vue Composable Patterns (useMarketData.js)

## Role

`useMarketData` is the ViewModel layer — it owns all reactive state and
orchestrates data fetching, polling, and persistence. Components should
not call `stockApi.js` directly.

## State Exposed

```js
const {
    watchlist,       // ref([]) — persisted to localStorage
    holdings,        // ref([]) — persisted to localStorage
    currentCode,     // ref('')
    currentStock,    // ref(null) — { code, name, price, preClose }
    klineData,       // ref([]) — standardized [time,open,close,high,low,vol]
    orderBook,       // ref(null) — { price, bids[5], asks[5] }
    marketStatus,    // ref('CLOSED') — CLOSED|PRE|TRADING|BREAK
    isPolling,       // ref(false)
} = useMarketData();
```

## Persistence Pattern

Use `watch(..., { deep: true })` to auto-save refs to localStorage:

```js
watch(watchlist, (val) => {
    localStorage.setItem('molica_watchlist', JSON.stringify(val));
}, { deep: true });
```

Keys: `molica_watchlist`, `molica_holdings`.

## Polling Strategy

Adaptive polling interval based on market status:

| Status | Interval |
|--------|----------|
| TRADING / PRE | 1 second |
| BREAK (noon) | 60 seconds |
| CLOSED | 30 seconds |

Uses `setTimeout` recursion (not `setInterval`) to avoid overlap.
Deduplication via `lastDataSignature` — skips re-render if data unchanged.

## Market Status Detection

```js
checkMarketStatus() // → 'CLOSED' | 'PRE' | 'TRADING' | 'BREAK'
// PRE:     09:15 – 09:30
// TRADING: 09:30 – 11:30, 13:00 – 15:00
// BREAK:   11:30 – 13:00
```

## Data Normalization

Min-data (分时) is transformed to the same kline format as daily data:

```js
// Min-data: { time, price, avg, vol }
// Normalized: [time, price, price, price, price, vol, avg]
//              [0]   open  close  low   high  [5]  [6]
```

Note: for min-data, open=close=low=high=price (no OHLC spread).

## Adding a New Composable

Follow the same pattern:
1. Name it `useXxx.js` in `src/composables/`
2. Return all reactive state and methods from the function
3. Handle persistence with `watch` + `localStorage` if needed
4. Keep API calls inside the composable, not in components
