---
name: molica-patterns
description: Coding patterns extracted from the molica stock terminal project
version: 1.0.0
source: local-git-analysis
analyzed_commits: 6
---

# Molica Stock Terminal Patterns

## Tech Stack

- **Framework**: Vue 3 (Composition API) + Vue CLI
- **Charts**: ECharts 6 + Lightweight Charts 4
- **HTTP**: Axios
- **Language**: JavaScript (no TypeScript)
- **Linting**: ESLint + eslint-plugin-vue

## Commit Conventions

Mixed Chinese and English commit messages. Partial conventional commits:

- `feat:` — new features (e.g., `feat: 更新图表组件和策略引擎`)
- `fix:` — bug fixes (e.g., `fix:优化面板`)
- Plain Chinese — quick patches or optimizations (e.g., `淡定点`, `优化推理`)

**Recommendation**: Prefer `feat:` / `fix:` / `refactor:` / `chore:` prefixes for clarity.

## Code Architecture

```
src/
├── App.vue                        # Root component
├── main.js                        # App entry point
├── assets/
│   ├── logo.png
│   └── theme.css                  # Global theme styles
├── components/
│   ├── StockTerminal.vue          # Main terminal component (most-changed)
│   ├── StrategyRadar.vue          # Strategy radar chart
│   └── terminal/                  # Sub-components for terminal panels
│       ├── OrderBook.vue
│       ├── ResearchPanel.vue
│       └── SignalDashboard.vue
├── composables/
│   └── useMarketData.js           # Vue composable for market data state
├── services/
│   ├── aiService.js               # AI inference / analysis service
│   ├── stockApi.js                # Stock data API calls (Axios)
│   └── strategyEngine.js         # Trading strategy logic
└── utils/
    ├── ChartController.js         # ECharts / chart management
    └── indicators.js              # Technical indicator calculations
```

## File Co-Change Patterns

These files frequently change together — treat them as a logical unit:

| Group | Files |
|-------|-------|
| **Data layer** | `stockApi.js` + `strategyEngine.js` + `useMarketData.js` |
| **AI/Analysis** | `aiService.js` + `strategyEngine.js` |
| **UI** | `StockTerminal.vue` + `App.vue` + `theme.css` |

When modifying one file in a group, check if the others need updating too.

## Workflows

### Adding a New Terminal Panel

1. Create `src/components/terminal/PanelName.vue`
2. Import and register it in `src/components/StockTerminal.vue`
3. Wire data via `src/composables/useMarketData.js`

### Adding a New Technical Indicator

1. Implement calculation in `src/utils/indicators.js`
2. Expose via `src/utils/ChartController.js` if chart rendering is needed
3. Consume in `src/services/strategyEngine.js` for signal generation

### Adding a New API Endpoint

1. Add the Axios call in `src/services/stockApi.js`
2. Update `src/composables/useMarketData.js` to expose the data reactively
3. Consume in the relevant component or strategy

### Updating AI Analysis

1. Modify prompt/logic in `src/services/aiService.js`
2. Update `src/services/strategyEngine.js` if strategy signals change
3. Reflect changes in `src/components/terminal/SignalDashboard.vue`

## Component Conventions

- **PascalCase** filenames for all `.vue` components
- **Composition API** (`setup()` or `<script setup>`) — not Options API
- **Composables** prefixed with `use` (e.g., `useMarketData.js`)
- Sub-components for the terminal live in `src/components/terminal/`

## Service Conventions

- Services are plain JS modules (not classes)
- Axios calls live exclusively in `stockApi.js`
- `strategyEngine.js` is pure logic — no direct DOM or Vue dependencies
- `aiService.js` handles all LLM/AI inference calls

## Debug Files

`debug_eastmoney.js` and `debug_leou.js` are temporary debug scripts at the repo root.
These should NOT be committed to production branches — add to `.gitignore` when done.

## Testing Patterns

No test files detected in the repository. Consider adding:

- Unit tests for `src/utils/indicators.js` (pure functions, easy to test)
- Unit tests for `src/services/strategyEngine.js` (pure logic)
- Framework: Vitest (recommended for Vue 3 projects)

