---
name: molica-ai-analysis
description: AI/LLM analysis patterns for molica (DeepSeek integration)
version: 1.0.0
source: local-git-analysis
---

# AI Analysis Patterns (aiService.js)

## LLM Provider

DeepSeek Chat API (`deepseek-chat` model, can swap to `deepseek-reasoner` for R1).

Config via environment variable:

```
VUE_APP_DEEPSEEK_API_KEY=sk-xxx   # in .env.local
```

Falls back to a hardcoded demo key if env is missing (not for production).

## Main Function Signature

```js
analyzeRisksWithLLM(
    stockInfo,       // { name, code, price, changePercent }
    fundamentalInfo, // { pe, pb, roe, marketCap }
    klineData,       // last 20 days of kline
    newsData,        // [{ title, date, source }]
    concepts,        // string[] — sector tags
    marketIndices,   // A-share indices
    globalIndices,   // US/HK indices
    macroNews,       // macro headlines
)
```

Returns a parsed JSON object (never throws — falls back to `fallbackAnalysis()`).

## Response Schema

```js
{
    score: 0-100,
    riskLevel: '低/中/高风险',
    summary: string,
    fundamentalAnalysis: string,
    technicalAnalysis: string,
    supportPrice: number | null,
    pressurePrice: number | null,
    negativeAlerts: string[],
    riskFactors: {
        market: 0-10,
        valuation: 0-10,
        financial: 0-10,
        sentiment: 0-10,
        liquidity: 0-10,
    },
    suggestion: '买入|增持|持有|减持|卖出',
    confidence: '88%',
}
```

## Prompt Engineering Notes

- `temperature: 0.3` — low for deterministic analysis
- `response_format: { type: 'json_object' }` — forces JSON output
- System prompt uses Chain-of-Thought (CoT) with Bear/Bull debate structure
- **Limit-up detection**: if `changePercent > 9%`, switch to momentum strategy framing
- Macro keywords (geopolitical risk, Fed policy, sanctions) must raise `market` risk score

## Technical Context Injected into Prompt

Before calling the LLM, compute and inject:
- MACD state (gold cross / dead cross)
- Bollinger band position (above upper / below lower / inside)
- RSI value with overbought/oversold thresholds

## Fallback

If the API call fails, `fallbackAnalysis()` returns a neutral 50-score object
with `suggestion: '观望'` and `confidence: '0%'`. Never let the UI crash.

## Adding New Analysis Dimensions

1. Fetch the new data in `StockTerminal.vue` or `useMarketData.js`
2. Pass it as a new parameter to `analyzeRisksWithLLM`
3. Add it to the `userPrompt` string with a clear section header
4. Update the response schema if new fields are needed
