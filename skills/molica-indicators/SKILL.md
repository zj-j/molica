---
name: molica-indicators
description: Technical indicator calculation patterns used in molica
version: 1.0.0
source: local-git-analysis
---

# Technical Indicators (indicators.js)

## Data Format Convention

All indicators expect kline data as a 2D array:

```
[time, open, close, high, low, vol]
 [0]   [1]   [2]   [3]  [4]  [5]
```

Close price is always at index `[2]`. High at `[3]`, Low at `[4]`.

## Available Indicators

| Function | Params | Returns |
|----------|--------|---------|
| `calculateMA(data, dayCount)` | period: 5/10/20 | `number[]` (null-padded) |
| `calculateRSI(data, period=14)` | Wilder smoothing | `number[]` (null-padded) |
| `calculateMACD(data, short=12, long=26, mid=9)` | standard params | `{ diff, dea, macd }` |
| `calculateBOLL(data, n=20, p=2)` | standard params | `{ upper, mid, lower }` |
| `calculateKDJ(data, n=9, m1=3, m2=3)` | standard params | `{ k, d, j }` |

## Null-Padding Pattern

All indicators return arrays of the same length as input, with `null` for
positions where there is insufficient history:

```js
// MA(5) on 3 bars → [null, null, null, null, value, value, ...]
result.push(null); // when i < dayCount - 1
```

Always guard against null before using values:

```js
if (rsi[i] != null && rsi[i] < 30) { /* oversold */ }
```

## EMA Implementation

Internal `calcEMA` uses SMA seed (first N bars) then Wilder/EMA smoothing:

```
k = 2 / (n + 1)
EMA[i] = data[i] * k + EMA[i-1] * (1 - k)
```

RSI uses Wilder smoothing (alpha = 1/period), equivalent to EMA with period.

## Adding a New Indicator

1. Add the export function to `src/utils/indicators.js`
2. Follow the null-padding pattern for warmup periods
3. Import in `src/services/strategyEngine.js` if used for signals
4. Import in `src/services/aiService.js` if used for AI context
