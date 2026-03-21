# MOLICA QUANT (魔力卡量化终端)

[![Vue 3](https://img.shields.io/badge/Vue-3.x-42b883.svg)](https://vuejs.org/)
[![ECharts](https://img.shields.io/badge/Apache-ECharts-CA3237.svg)](https://echarts.apache.org/)
[![DeepSeek](https://img.shields.io/badge/AI-DeepSeek%20R1-blue.svg)](https://deepseek.com/)

> **Next-Generation AI Financial Terminal**
>
> Molica Quant 是一个基于 Vue 3 和 DeepSeek R1 构建的现代化金融量化分析终端。它结合了极客美学（Cyberpunk UI）与深度金融数据分析，旨在提供沉浸式的操盘体验。

![Dashboard Main](public/screenshots/dashboard_preview.png)

---

## 🚀 核心特性 (Core Features)

### 1. 沉浸式终端体验 (Immersive Terminal)

![Terminal UI](public/screenshots/immersive_ui.png)

-   **Cyberpunk / Bloomberg 风格 UI**: 深色高对比度界面，霓虹配色，专为长时间盯盘设计。
-   **Hacker Matrix Effects**: 独特的"骇客模式"数据加载动画，模拟量化核心运算过程。
-   **响应式布局**: 支持桌面端宽屏与移动端适配。

### 2. 深度市场数据 (Market Depth)

![Order Book Visualization](public/screenshots/orderbook.png)

-   **L2 Order Book**: 实时渲染买卖五档（Bid/Ask）盘口，通过 `OrderBook` 组件可视化挂单量（Depth Visualization）。
-   **实时分时/K 线图表**: 基于 **Apache ECharts** 深度定制，支持：
    -   分时图 (Minute Line) + 成交量
    -   蜡烛图 (Candlestick) + 均线 (MA) / 布林带 (BOLL)
    -   副图指标：MACD, KDJ, VOL
    -   动态支撑/压力线绘制

### 3. AI 智能决策引擎 (AI Strategy Engine)

![AI Risk Report](public/screenshots/ai_report.png)

-   **DeepSeek R1 集成**: 内置模拟的大模型推理接口，生成结构化的个股风险评估报告。
-   **T+0 实时信号**: 基于 `StrategyEngine` 算法，盘中实时捕捉买卖点（Flash Alert）。
-   **8 大量化策略**: 趋势分级、量价形态、K线形态、箱体震荡、缠论、波浪理论、情绪周期、龙头策略。
-   **智能研报缓存 (Smart Cache v2)**:
    -   本地持久化存储 AI 报告，支持 TTL 过期机制。
    -   价格波动监测：当价格偏离 >2% 时自动触发重新分析。

### 4. 风险管理 (Risk Management)

-   **多级止损引擎**: 固定止损 + ATR 动态止损 + 移动止损 + 分批止盈。
-   **仓位管理**: Kelly 公式建议仓位，集中度预警。
-   **风险度量**: 胜率、盈亏比、最大回撤、CVaR、Sortino 比率。
-   **自选股监控**: 快速切换不同标的，实时批量行情刷新。
-   **持仓盈亏追踪**: 实时计算预估盈亏比例，权益曲线记录。

---

## 🧩 组件架构 (Component Architecture)

项目采用 **Vue 3 Composition API** + **Composable 模式**，实现了高度模块化：

```
src/
├── components/
│   ├── StockTerminal.vue           # 终端主控容器 (薄壳，~150行)
│   └── terminal/
│       ├── AIAnalysisModal.vue     # AI 分析弹窗
│       ├── NewsPanel.vue           # 新闻面板
│       ├── OrderBook.vue           # 市场深度 (L2买卖盘)
│       ├── PositionModal.vue       # 持仓编辑弹窗
│       ├── ResearchPanel.vue       # 研究面板 (薄壳)
│       ├── RiskConfigModal.vue     # 风控参数配置
│       ├── SidebarMarket.vue       # 侧栏大盘指数
│       ├── SidebarWatchlist.vue    # 侧栏自选列表
│       ├── SignalDashboard.vue     # AI信号仪表盘
│       └── rp/                     # ResearchPanel 子组件
│           ├── RpSignalHeader.vue  # 信号头部 + 操作建议
│           ├── RpTrendForecast.vue # 趋势预测
│           ├── RpSentimentCycle.vue# 情绪周期
│           ├── RpSignalComposition.vue # 信号组成
│           ├── RpStructureAnalysis.vue # 结构分析
│           └── RpDragonHead.vue    # 龙头特征
├── composables/
│   ├── useMarketData.js            # 行情数据获取与轮询
│   ├── usePortfolio.js             # 持仓、风控、交易记录
│   ├── useChartRenderer.js         # ECharts 图表渲染
│   ├── useAIAnalysis.js            # AI 分析流程 + SmartCache
│   ├── useT0Signal.js              # T+0 策略信号
│   ├── useSidebarData.js           # 侧栏数据 (指数/新闻)
│   └── useSidebarLayout.js         # 侧栏折叠状态
├── services/
│   ├── aiService.js                # LLM 接口 + Prompt 工程
│   ├── strategyEngine.js           # 策略引擎 (聚合8大策略)
│   ├── stockApi.js                 # 行情数据源 (东财/新浪 JSONP)
│   ├── riskManager.js              # 风险管理核心模块
│   └── backtestEngine.js           # 回测引擎
├── strategies/                     # 独立策略模块
│   ├── index.js                    # 策略注册表
│   ├── trendClassifier.js          # 趋势分级
│   ├── volumePatterns.js           # 量价形态
│   ├── candlestickPatterns.js      # K线形态
│   ├── boxOscillation.js           # 箱体震荡
│   ├── chanTheory.js               # 缠论
│   ├── elliottWave.js              # 波浪理论
│   ├── sentimentCycle.js           # 情绪周期
│   └── dragonHead.js               # 龙头策略
└── utils/
    ├── ChartController.js          # ECharts 实例封装
    ├── indicators.js               # 技术指标 (MA/MACD/KDJ/RSI/BOLL/ATR)
    ├── format.js                   # 格式化工具
    └── behavioralFactors.js        # 行为因子
```

---

## 🛠️ 技术栈 (Tech Stack)

-   **Frontend Framework**: Vue.js 3 (Composition API)
-   **State Management**: Composable 模式 (`ref`, `watch`, `computed`)
-   **Visualization**: Apache ECharts 6.x
-   **CSS**: Scoped CSS + CSS Variables (Design Tokens)
-   **Build Tool**: Vue CLI / Webpack
-   **Testing**: Vitest + jsdom

---

## 📦 安装与运行 (Installation)

### 环境要求

-   Node.js >= 16.0

### 本地启动

```bash
# 1. 克隆项目
git clone https://github.com/your-repo/molica-quant.git

# 2. 安装依赖
npm install

# 3. 启动开发服务器
npm run dev

# 4. 运行测试
npm test
```

### 构建部署

```bash
npm run build
```

---

## 📝 开发计划 (Roadmap)

-   [x] 基础行情终端 (K 线/分时)
-   [x] AI 风险评估报告接入
-   [x] 组件化重构 (Terminal Split)
-   [x] Composable 状态解耦
-   [x] 8 大量化策略引擎
-   [x] 风险管理模块 (止损/仓位/度量)
-   [x] 单元测试覆盖 (Vitest)
-   [ ] **Backtest Mode**: 历史数据回测功能
-   [ ] **Real WebSocket**: 接入真实交易所 WebSocket 数据

---

**MOLICA QUANT** - _Decrypting the Market with Intelligence._
