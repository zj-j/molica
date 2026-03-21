---
name: molica-strategy
description: Trading strategy engine patterns for molica
version: 1.0.0
source: local-git-analysis
---

# Strategy Engine Patterns (strategyEngine.js)

## Architecture

`StrategyEngine` is a plain ES6 class with no Vue/DOM dependencies.
It is pure logic — instantiate once and call `analyze(klineData)`.

```js
import { StrategyEngine } from '@/services/strategyEngine';
const engine = new StrategyEngine();
const result = engine.analyze(klineData);
```

## AnalysisResult Shape

```js
{
    action: 'BUY' | 'SELL' | 'HOLD',
    type: string,       // e.g. 'BOLL_REVERSION', 'MACD_TREND', 'VOL_BREAKOUT'
    confidence: number, // 0.0 – 1.0
    message: string,    // Chinese display message
}
```

## Strategy Priority (waterfall)

Strategies run in order; the first non-HOLD result wins:

1. **Bollinger Reversion** — price vs bands + RSI overbought/oversold
2. **MACD Trend** — gold cross / dead cross + MA alignment
3. **Volume Breakout** — vol spike (>2.5x avg) + price direction

## Guard Conditions (always check first)

```js
// 1. Insufficient data
if (klineData.length < 30) return HOLD;

// 2. Suspended stock (zero volume)
if (lastVol === 0) return HOLD;

// 3. Outside trading hours (9:35–11:30, 13:00–14:57)
if (!this.isValidTime(timeStr)) return HOLD;
```

## Bollinger Band Special Case

When bandwidth is too narrow (< 0.5% of mid), BOLL is invalid (min-data):

```js
if ((upper - lower) / mid < 0.005) return { action: 'HOLD' };
```

RSI > 85 with price above upper band = super momentum (疑似板上), do NOT sell.

## Confidence Levels

| Signal | Confidence |
|--------|-----------|
| BOLL_REVERSION | 0.85 |
| MACD_TREND (zero-axis) | 0.90 |
| MACD_REBOUND (below zero) | 0.60 |
| VOL_BREAKOUT sell | 0.80 |
| VOL_BREAKOUT buy | 0.75 |

## Adding a New Strategy

1. Add a `checkXxx(...)` method to `StrategyEngine`
2. Call it in `analyze()` after existing checks, before the final HOLD return
3. Import any new indicators from `@/utils/indicators`
4. Keep it pure — no async, no side effects
