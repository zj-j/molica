# CLAUDE.md

此文件为 Claude Code (claude.ai/code) 在处理本仓库代码时提供指导。

## 命令

```bash
# 开发环境（需要同时运行两者）
npm run dev          # 仅运行 Vue 开发服务器（端口 8080）
npm run proxy        # 仅运行新闻代理服务器（端口 3001）
npm run dev:all      # 通过 concurrently 同时运行两者

# 构建与代码检查
npm run build
npm run lint

# 测试
npm test             # 运行所有测试一次 (vitest --run)
npm run test:watch   # 监听模式 (Watch mode)

# 运行单个测试文件
npx vitest --run tests/unit/format.test.js
```

## 环境变量

将 `.env.example` 复制为 `.env.local` 并设置：
```
VUE_APP_DEEPSEEK_API_KEY=sk-your-key-here
```

代理服务器 (`proxy-server.js`) 通过 Puppeteer 处理财联社和雪球新闻 API 的 Cookie 管理。它会将 Cookie 缓存到 `.cookie-cache.json`（已在 git 中忽略）。

## 架构

基于 Vue 3 Composition API 的应用，未使用 Vuex — 所有状态都通过模块级的单例 `ref` 存在于 composables 中。

### 数据流

```
stockApi.js (东财/新浪 JSONP)
  → useMarketData.js (单例, 轮询, 数据标准化)
    → useChartRenderer.js (ECharts 渲染)
    → useT0Signal.js → strategyEngine.js → strategies/*
    → useAIAnalysis.js → aiService.js (DeepSeek R1)
    → usePortfolio.js (持仓, 风控, 权益曲线)
```

### 核心架构决策

**`useMarketData` 是一个单例** — 模块级的 ref 在所有组件实例和路由之间共享。不要将其包装在 `reactive()` 中，也不要在每个组件中重新初始化。

**`usePortfolio` 是唯一的数据源（Single Source of Truth）**，负责管理 `riskConfig`。不要在其他地方重复定义风控配置。

**`strategyEngine.js`** 使用带有 Z-score 标准化的贝叶斯信号融合技术，聚合了 `src/strategies/` 下的 8 种策略。它包含一个 `_indicatorCache` 用于增量更新（当数据增长 ≤ 2 根 K 线时复用缓存）。

**`StockTerminal.vue` 是一个薄壳组件（~150行）** — 所有核心逻辑都在 composables 中。请保持这种设计理念。

**`ResearchPanel.vue` 也是一个薄壳组件** — 具体的显示逻辑被拆分到了 `src/components/terminal/rp/` 目录下的 6 个子组件中。

### 路由（Hash 模式）

| 路径 | 视图 | 用途 |
|------|------|---------|
| `/` | TerminalView | 主交易终端 |
| `/screener` | ScreenerView | 股票选股器 |
| `/backtest` | BacktestView | 策略回测 |
| `/strategies` | StrategyView | 策略管理 |
| `/anti-quant` | AntiQuantView | 反量化分析 |
| `/anti-quant/qualified` | AntiQuantDetailsView | 符合量化特征的股票 |
| `/anti-quant/unqualified` | AntiQuantDetailsView | 无明显量化特征的股票 |

### 测试

测试文件位于 `tests/unit/` 和 `tests/integration/`。`tests/helpers/makeKline.js` 辅助函数用于构建 K 线测试数据 — 字段顺序为 `[time, open, close, high, low, vol]`（注意：索引 3 为 high，索引 4 为 low）。

### CSS 规范

ResearchPanel 的子组件使用 BEM 风格命名 `.rp__*`。通过 CSS 变量统一管理设计令牌（Design tokens）：`--success`, `--danger`, `--warning`, `--text-1/2/3`, `--border`, `--font-mono`。
