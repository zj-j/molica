---
name: molica-ui
description: UI design system and component patterns for molica stock terminal
version: 1.0.0
source: local-git-analysis
---

# Molica UI Design System

## Visual Identity

**风格**: 暗色量化终端 / Cyberpunk HUD — 深空黑底 + 青色/品红霓虹光晕 + 扫描线纹理

设计目标：信息密度高、视觉噪音低、数据优先。

---

## Color System (theme.css)

所有颜色通过 CSS 变量统一管理，**禁止在组件内硬编码颜色**（现有代码有部分违规，新代码必须遵守）。

### Surfaces

```css
--bg-0: #05080a          /* 最深背景，body */
--bg-1: #070c10          /* 次级背景 */
--bg-2: #0b1218          /* 卡片/面板底色 */
--panel: rgba(10,16,22,0.78)        /* 半透明面板 */
--panel-strong: rgba(10,16,22,0.92) /* 强遮罩面板 */
```

### Borders & Glow

```css
--border: rgba(120,180,255,0.12)       /* 默认边框 */
--border-strong: rgba(120,180,255,0.22)/* 强调边框 */
--glow-cyan: rgba(64,214,255,0.18)     /* 青色光晕 */
--glow-magenta: rgba(255,77,255,0.1)   /* 品红光晕 */
```

### Text Hierarchy

```css
--text-1: rgba(235,245,255,0.92)  /* 主标题、重要数据 */
--text-2: rgba(235,245,255,0.72)  /* 正文、默认文字 */
--text-3: rgba(235,245,255,0.52)  /* 辅助说明、时间戳 */
```

### Semantic Accents

```css
--accent:   #43d6ff  /* 主强调色（青色）— 选中、焦点、链接 */
--accent-2: #b46bff  /* 副强调色（品红）— 次要高亮 */
--success:  #3ee28f  /* 成功、盈利 */
--warning:  #ffcc66  /* 警告、注意 */
--danger:   #ff5468  /* 危险、亏损 */
```

### A股涨跌色（与国际惯例相反）

```css
/* 中国A股：红涨绿跌 */
.text-up   { color: #ff3333; }  /* 涨 = 红 */
.text-down { color: #00cc00; }  /* 跌 = 绿 */
```

---

## Typography

```css
--font-ui:   "Rajdhani", "Segoe UI", sans-serif   /* UI 文字，标题 */
--font-mono: "Share Tech Mono", monospace          /* 数字、代码、价格 */
```

**规则**：
- 所有价格、数量、时间戳 → `font-family: var(--font-mono)`
- 标签、标题、按钮文字 → `font-family: var(--font-ui)`
- 面板标题：`font-size: 12px; color: #666; font-weight: normal; letter-spacing: 1px; text-transform: uppercase`

---

## Spacing & Radius

```css
--radius-sm: 8px
--radius-md: 12px
--gap-1: 8px
--gap-2: 12px
--gap-3: 16px
--gap-4: 20px
```

---

## Global Primitives (可复用 class)

定义在 `theme.css`，所有组件可直接使用：

```html
<!-- 半透明毛玻璃面板 -->
<div class="m-panel">...</div>
<div class="m-panel m-panel--strong">...</div>

<!-- 文字层级 -->
<span class="m-title">主标题</span>
<span class="m-subtle">辅助文字</span>

<!-- 渐变分割线 -->
<div class="m-divider"></div>

<!-- 按钮 -->
<button class="m-btn">操作</button>

<!-- 输入框 -->
<input class="m-input" />
```

---

## Background Effect

`body::before` 实现全局背景层（pointer-events: none，不影响交互）：
- 左上角青色径向渐变光晕
- 右上角品红径向渐变光晕
- CRT 扫描线纹理（2px 重复线性渐变）
- RGB 色差噪点（3px 重复线性渐变）

**不要修改这个背景层**，它是整个视觉风格的基础。

---

## Layout Architecture

```
┌─────────────────────────────────────────────────────┐
│  TopBar (股票信息 + 市场状态 + 操作按钮)              │
├──────────┬──────────────────────────┬───────────────┤
│          │                          │               │
│  Left    │   Chart Area             │  Right Dock   │
│  Sidebar │   (ECharts / LW Charts)  │  (可折叠)     │
│  (可折叠)│                          │               │
│          ├──────────────────────────┤               │
│          │   Bottom Panel           │               │
│          │   (OrderBook/Signal/...)  │               │
└──────────┴──────────────────────────┴───────────────┘
```

- Left Sidebar 和 Right Dock 均支持折叠，状态持久化到 `localStorage`
- 折叠键：`MOLICA_LEFT_SIDEBAR`、`MOLICA_RIGHT_DOCK`

---

## Panel Section Pattern

底部面板的每个子面板遵循统一结构：

```html
<div class="panel-section">
    <h3>面板标题 (ENGLISH LABEL)</h3>
    <!-- 内容 -->
</div>
```

```css
.panel-section {
    flex: 1;
    min-width: 240px;
    border-right: 1px solid #333;
    padding: 12px;
    display: flex;
    flex-direction: column;
}
.panel-section h3 {
    margin: 0 0 12px 0;
    font-size: 12px;
    color: #666;
    font-weight: normal;
}
```

---

## Animation Patterns

### 脉冲指示灯（状态点）

```css
.pulse-icon {
    width: 6px; height: 6px;
    border-radius: 50%;
    animation: blink 1s infinite;
}
.pulse-icon.red  { background: #ff003c; }
.pulse-icon.cyan { background: #00f3ff; }
```

### 警报卡片（BUY/SELL 信号触发）

```css
.flash-alert {
    background: rgba(255,0,60,0.1);
    border: 1px solid #ff003c;
    animation: alert-pulse 2s infinite;
}
@keyframes alert-pulse {
    50% { box-shadow: 0 0 15px rgba(255,0,60,0.3); }
}
```

### 扫描线加载动画

```css
.scan-line {
    height: 2px;
    background: #00f3ff;
    box-shadow: 0 0 10px #00f3ff;
    animation: loading-scan 1s infinite alternate;
}
@keyframes loading-scan {
    0%   { opacity: 0.3; width: 20%; }
    100% { opacity: 1;   width: 60%; }
}
```

### 按钮 Hover 效果

```css
.m-btn:hover {
    transform: translateY(-1px);
    border-color: rgba(67,214,255,0.35);
    box-shadow: 0 0 0 1px rgba(67,214,255,0.08), 0 18px 50px rgba(0,0,0,0.35);
    transition: 120ms ease;
}
```

---

## Order Book Depth Visualization

深度图用绝对定位的背景色块表示量级，不用独立图表：

```html
<div class="book-row">
    <!-- 背景深度条（绝对定位，z-index:1） -->
    <div class="depth-fill bid-bg" :style="{width: (vol/maxVol*100)+'%'}"></div>
    <!-- 文字内容（z-index:2） -->
    <span class="label">买1</span>
    <span class="price text-up">10.52</span>
    <span class="vol">3200</span>
</div>
```

```css
.depth-fill { position: absolute; top:0; bottom:0; right:0; opacity:0.2; transition: width 0.3s ease; }
.bid-bg { background: #ff3333; }  /* 买盘 = 红 */
.ask-bg { background: #00cc00; }  /* 卖盘 = 绿 */
```

---

## Confidence Bar Pattern

置信度进度条（细线风格）：

```html
<div class="confidence-bar">
    <div class="fill" :style="{width: (confidence*100)+'%'}"></div>
</div>
```

```css
.confidence-bar { height: 4px; background: rgba(255,255,255,0.1); border-radius: 2px; overflow: hidden; }
.confidence-bar .fill { height: 100%; background: #ff003c; box-shadow: 0 0 5px #ff003c; }
```

---

## Hacker Boot Effect

启动时的"黑客终端"文字滚动效果，增强科技感：

```js
const HACKER_TEXTS = [
    "INITIALIZING QUANTUM CORE...",
    "ESTABLISHING SECURE CONNECTION TO EXCHANGE NODES...",
    // ...
]
// 每隔 ~150ms 随机追加一行，持续约 2s
```

---

## Empty State Pattern

数据加载中或无数据时的占位：

```html
<div class="empty-state">
    <div class="scanner"></div>
    连接交易所 L2 数据流...
</div>
```

```css
.empty-state { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#444; font-size:10px; }
.scanner { width:40px; height:1px; background:#00f3ff; box-shadow:0 0 5px #00f3ff; animation:scan 1s infinite alternate; }
```

---

## AI Report Modal

AI 分析弹窗使用全屏遮罩 + 居中卡片：
- 遮罩：`background: rgba(0,0,0,0.85); backdrop-filter: blur(4px)`
- 卡片：`.m-panel.m-panel--strong` + `max-width: 720px`
- 加载中显示 Hacker 文字滚动效果
- 结果展示：雷达图（ECharts）+ 文字分析 + 风险因子评分

---

## Do / Don't

| Do | Don't |
|----|-------|
| 用 CSS 变量引用颜色 | 硬编码 `#ff3333` 在组件 style 里 |
| 数字用 `--font-mono` | 数字用 UI 字体 |
| 用 `m-panel` class | 重复写 backdrop-filter |
| 动画 duration ≤ 300ms（交互反馈） | 超过 500ms 的非循环动画 |
| 空状态用扫描线占位 | 空白或 spinner |
| 涨红跌绿（A股规范） | 涨绿跌红（国际规范） |
