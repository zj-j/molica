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
-   **Hacker Matrix Effects**: 独特的“骇客模式”数据加载动画，模拟量化核心运算过程。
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
-   **智能研报缓存 (Smart Cache v2)**:
    -   本地持久化存储 AI 报告，支持 TTL 过期机制。
    -   价格波动监测：当价格偏离 >2% 时自动触发重新分析。

### 4. 组合管理 (Portfolio Management)

-   **自选股监控**: 快速切换不同标的。
-   **持仓盈亏追踪**: 实时计算预估盈亏比例。
-   **模拟交易录入**: 提供简单的持仓成本录入功能。

---

## 🧩 组件架构 (Component Architecture)

项目采用 **Vue 3 Composition API** 进行重构，实现了高度模块化：

```
src/
├── components/
│   ├── StockTerminal.vue       # [核心] 终端主控容器，负责状态统筹与布局
│   ├── StrategyRadar.vue       # [即将推出] 策略雷达图
│   └── terminal/               # [子模块] 终端功能区域拆分
│       ├── OrderBook.vue       # 市场深度组件 (L2买卖盘/挂单墙)
│       └── SignalDashboard.vue # AI信号仪表盘 (闪烁警报/信心指数/研报摘要)
├── composables/
│   └── useMarketData.js        # [Hook] 统一管理市场数据流 (WebSocket/Polling)
├── services/
│   ├── aiService.js            # LLM 接口服务与 Prompt 工程
│   ├── strategyEngine.js       # 本地量化策略算法 (SMA/RSI/Trend)
│   └── stockApi.js             # 模拟行情数据源提供者
└── utils/
    ├── ChartController.js      # ECharts 实例封装，解耦图表逻辑
    └── indicator.js            # 技术指标计算库 (MA/MACD/KDJ)
```

### 核心组件说明

#### `<StockTerminal />`

应用的主入口，类似于操作系统的 Desktop。它负责：

-   协调全局状态（当前股票、K 线数据、用户持仓）。
-   管理弹窗（AI 模态框、持仓编辑）。
-   响应周期切换（分时/日 K/周 K）。

#### `<OrderBook />`

**位置**: 右侧面板上部
**功能**:

-   接收 `orderBook` 数据对象。
-   计算最大挂单量 `maxDepthVol` 以绘制深度背景条。
-   渲染类似于专业交易软件的 "Sci-Fi" 风格买卖盘列表。

#### `<SignalDashboard />`

**位置**: 右侧面板下部
**功能**:

-   **Flash Alert**: 当 `T+0 Signal` 触发时，显示呼吸灯动画卡片。
-   **Verdict Display**: 展示 AI 的综合评分、建议方向（做多/做空/持有）及信心指数。
-   视觉上采用 "Quant Intervention" 风格设计。

---

## 🛠️ 技术栈 (Tech Stack)

-   **Frontend Framework**: Vue.js 3
-   **State Management**: Vue Reactivity System (`ref`, `reactive`, `watch`)
-   **Visualization**: Apache ECharts 5.x
-   **CSS Pre-processor**: Scoped CSS (Native)
-   **Build Tool**: Vue CLI / Webpack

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
npm run serve
```

### 构建部署

```bash
# 编译生产环境代码
npm run build
```

---

## 📝 开发计划 (Roadmap)

-   [x] 基础行情终端 (K 线/分时)
-   [x] AI 风险评估报告接入
-   [x] 组件化重构 (Terminal Split)
-   [ ] **Strategy Radar**: 多维因子分析雷达图
-   [ ] **Backtest Mode**: 历史数据回测功能
-   [ ] **Real WebSocket**: 接入真实交易所 WebSocket 数据

---

**MOLICA QUANT** - _Decrypting the Market with Intelligence._
