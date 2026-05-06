# GEMINI.md - Molica Quant (魔力卡量化终端)

## Project Overview
Molica Quant is a next-generation AI financial terminal built with **Vue 3 (Composition API)** and **DeepSeek R1**. It features a "Cyberpunk" aesthetic and provides deep market analysis, real-time T+0 signals, and automated risk management.

### Core Tech Stack
- **Frontend:** Vue 3, Vue Router (Hash Mode)
- **Visualization:** Apache ECharts 6.x
- **AI Integration:** DeepSeek R1 (via `aiService.js`)
- **State Management:** Composable Singleton Pattern (No Vuex/Pinia)
- **Testing:** Vitest + jsdom

---

## Architecture & Data Flow

### 1. Composable-First Design
The application logic is decoupled from UI components into **Composables**.
- **`useMarketData.js` (Singleton):** Centralized state for行情 (market data), polling, and watchlist.
- **`usePortfolio.js` (SOT):** Single Source of Truth for holdings, risk configuration, and equity curves.
- **`useAIAnalysis.js`:** Orchestrates AI report generation with Smart Cache v2 (TTL + price deviation triggers).

### 2. Quantitative Engine (`src/services/strategyEngine.js`)
The engine uses **Bayesian Signal Fusion** to combine multiple technical and behavioral factors.
- **Regime Detection:** Dynamically adjusts signal weights based on market state (Trending, Ranging, Volatile).
- **Z-Score Normalization:** Standardizes indicators (RSI, MACD, KDJ) to identify extreme deviations.
- **Strategy Registry:** Integrates 8 specialized strategy modules from `src/strategies/`.
- **Conflict Arbitration:** Resolves contradictions between structural (e.g., Chan Theory) and momentum (e.g., Dragon Head) signals.

### 3. Indicator Library (`src/utils/indicators.js`)
High-performance, vanilla JS implementations of:
- **Trend:** MA, EMA, MACD, ADX, Bias Rate.
- **Volatility:** BOLL, ATR, GARCH(1,1).
- **Momentum:** RSI, KDJ.
- **Specialized:** Z-Score, MACD Divergence Detection.

---

## Development Guidelines

### 🛠️ Key Commands
- `npm run dev:all`: Start both Vue dev server (8080) and News Proxy (3001).
- `npm run proxy`: Run only the news/cookie proxy (required for real-time news).
- `npm test`: Run Vitest suite.
- `npm run lint`: Execute ESLint.

### 📜 Coding Conventions
- **State:** Always use module-level `ref`s in composables for singleton state. Do NOT wrap them in `reactive()`.
- **Components:** Maintain `StockTerminal.vue` and `ResearchPanel.vue` as thin shells (~150 lines). Move UI logic to sub-components in `src/components/terminal/`.
- **K-Line Data:** Standardized array format: `[time, open, close, high, low, vol]`. Note: Index 3 is High, Index 4 is Low.
- **CSS:** Use BEM naming (`.rp__*`) and design tokens via CSS variables (see `src/assets/theme.css`).

### 🔒 Environment Setup
- Copy `.env.example` to `.env.local`.
- Required: `VUE_APP_DEEPSEEK_API_KEY`.

---

## Repository Structure
- `src/components/terminal/`: UI sub-modules (OrderBook, News, RiskConfig).
- `src/composables/`: State and business logic (MarketData, Portfolio, AI).
- `src/services/`: Core engines (Strategy, AI, Backtest, Risk).
- `src/strategies/`: Independent quant strategy modules.
- `src/utils/`: Pure functional utilities and indicator math.
- `tests/`: Unit and integration tests (Vitest).
