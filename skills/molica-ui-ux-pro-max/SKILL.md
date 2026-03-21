---
name: molica-ui-ux-pro-max
description: Pro-max UI/UX design system for molica — covers design tokens, Vue 3 component patterns, real-time data rendering, ECharts integration, financial terminal UX, and performance rules.
version: 2.0.0
source: local-git-analysis
---

# Molica UI/UX Pro-Max

> 这是 molica 项目的权威 UI/UX 参考。覆盖设计系统、Vue 3 组件规范、
> 实时数据渲染、ECharts 集成、金融终端 UX 原则和性能规则。

---

## 1. 设计语言

**风格定义**：暗色量化终端 / Cyberpunk HUD
- 深空黑底 + 青色/品红霓虹光晕 + CRT 扫描线纹理
- 信息密度优先，视觉噪音最小化
- 数据永远比装饰重要

**三条铁律**：
1. 颜色只用 CSS 变量，禁止组件内硬编码
2. 数字/价格/时间戳必须用 `--font-mono`
3. A股涨红跌绿（与国际惯例相反，这是业务规则）

---

## 2. Design Tokens (theme.css)

### Surfaces
```css
--bg-0: #05080a                        /* body 最深背景 */
--bg-1: #070c10                        /* 次级背景 */
--bg-2: #0b1218                        /* 卡片底色 */
--panel: rgba(10,16,22,0.78)           /* 半透明面板 */
--panel-strong: rgba(10,16,22,0.92)    /* 强遮罩（modal/header） */
```

### Borders & Glow
```css
--border: rgba(120,180,255,0.12)
--border-strong: rgba(120,180,255,0.22)
--glow-cyan: rgba(64,214,255,0.18)
--glow-magenta: rgba(255,77,255,0.1)
```

### Text Hierarchy（三级）
```css
--text-1: rgba(235,245,255,0.92)   /* 主标题、重要数字 */
--text-2: rgba(235,245,255,0.72)   /* 正文、默认 */
--text-3: rgba(235,245,255,0.52)   /* 辅助、时间戳、label */
```

### Semantic Colors
```css
--accent:   #43d6ff   /* 主强调（青）— 选中/焦点/链接 */
--accent-2: #b46bff   /* 副强调（品红）— 次要高亮 */
--success:  #3ee28f   /* 盈利/成功 */
--warning:  #ffcc66   /* 警告/注意 */
--danger:   #ff5468   /* 亏损/危险 */
```

### A股涨跌色（业务规则，不可改）
```css
/* 涨 = 红，跌 = 绿 */
.text-up   { color: #ff3333; }
.text-down { color: #00cc00; }

/* 深度图背景 */
.bid-bg { background: #ff3333; }   /* 买盘 */
.ask-bg { background: #00cc00; }   /* 卖盘 */
```

### Typography
```css
--font-ui:   "Rajdhani", "Segoe UI", sans-serif
--font-mono: "Share Tech Mono", monospace
```

### Spacing & Radius
```css
--radius-sm: 8px   --radius-md: 12px
--gap-1: 8px       --gap-2: 12px
--gap-3: 16px      --gap-4: 20px
```

---

## 3. Global Primitives

定义在 `theme.css`，所有组件直接使用，禁止重复实现：

```html
<!-- 毛玻璃面板 -->
<div class="m-panel">...</div>
<div class="m-panel m-panel--strong">...</div>

<!-- 文字层级 -->
<span class="m-title">主标题</span>
<span class="m-subtle">辅助说明</span>

<!-- 渐变分割线 -->
<div class="m-divider"></div>

<!-- 按钮 / 输入框 -->
<button class="m-btn">操作</button>
<input class="m-input" />
```

`.m-panel` = `backdrop-filter: blur(10px)` + 半透明背景 + 细边框 + 阴影，
**不要在组件里重复写这些属性**。

---

## 4. 布局架构

```
┌──────────────────────────────────────────────────────────┐
│  TopBar  股票信息 | 市场状态 | 周期切换 | 操作按钮         │
├──────────┬───────────────────────────┬───────────────────┤
│  Left    │  Chart Area               │  Right Dock       │
│  Sidebar │  (ECharts canvas)         │  (ResearchPanel)  │
│  可折叠  │                           │  可折叠           │
│          ├───────────────────────────┤                   │
│          │  Bottom Panel             │                   │
│          │  OrderBook | Signal | ... │                   │
└──────────┴───────────────────────────┴───────────────────┘
```

**折叠状态持久化**（localStorage key）：
- Left Sidebar → `MOLICA_LEFT_SIDEBAR` → `{ collapsed: boolean }`
- Right Dock   → `MOLICA_RIGHT_DOCK`   → `{ collapsed: boolean }`

折叠状态用 `watch` 自动同步，不要手动调用 save：
```js
watch(leftSidebarCollapsed, (v) => {
    localStorage.setItem('MOLICA_LEFT_SIDEBAR', JSON.stringify({ collapsed: !!v }))
})
```

---

## 5. Vue 3 组件规范

### 5.1 `<script setup>` 优先

所有组件使用 `<script setup>`，不用 Options API。

### 5.2 Props 命名与类型

```js
const props = defineProps({
    currentStock: { type: Object, default: null },
    klineData:    { type: Array,  default: () => [] },
    marketStatus: { type: String, default: '' },
    t0Signal:     { type: Object, default: null },
    aiReport:     { type: Object, default: null },
})
```

### 5.3 Computed 驱动视图

信号颜色、置信度、风险等级等派生状态全部用 `computed`，不要在模板里写逻辑：

```js
// ✅ 正确
const signalTone = computed(() => {
    const s = signalLabel.value
    if (/BUY|买|增/.test(s)) return 'long'
    if (/SELL|卖|减/.test(s)) return 'short'
    return 'neutral'
})

// ❌ 错误 — 模板里写三元
// :class="t0Signal.action === 'BUY' ? 'color-long' : 'color-short'"
```

### 5.4 data-attribute 驱动样式（推荐）

用 `data-*` 属性切换状态样式，比动态 class 更清晰：

```html
<div class="rp__sigLabel" :data-tone="signalTone">{{ signalLabel }}</div>
<div class="rp__proxItem" :data-level="p.level">...</div>
<div class="rp__event" :data-type="e.type">...</div>
```

```css
.rp__sigLabel[data-tone="long"]  { color: var(--success); }
.rp__sigLabel[data-tone="short"] { color: var(--danger); }
.rp__event[data-type="alert"]    { border-color: rgba(255,84,104,0.28); }
```

### 5.5 BEM 命名（组件内）

组件内 class 用 BEM，块名用组件缩写前缀：

```css
/* ResearchPanel → .rp */
.rp { }
.rp__header { }
.rp__card { }
.rp__blockTitle { }
.rp__level--focus { }   /* modifier */
```

### 5.6 Scoped Style

所有组件 style 加 `scoped`，全局样式只放 `theme.css`。

---

## 6. 实时数据渲染规范

### 6.1 防抖插入（避免布局抖动）

频繁更新列表时用 `requestAnimationFrame` 批量写入，防止触发 ResizeObserver loop：

```js
function pushTimeline(type, title, detail) {
    window.requestAnimationFrame(() => {
        timeline.value.unshift({ id: `${Date.now()}_${Math.random().toString(16).slice(2)}`, ts: new Date(), type, title, detail })
        if (timeline.value.length > 24) timeline.value.length = 24  // 硬上限
    })
}
```

### 6.2 数据去重（签名比对）

轮询数据到达时先比对签名，数据未变则跳过渲染：

```js
const newSignature = `MIN|${prePrice}|${data.length}|${lastBar?.time}_${lastBar?.vol}`
if (newSignature === lastDataSignature) return   // 跳过，不触发响应式更新
lastDataSignature = newSignature
```

### 6.3 Watch 变更检测

watch 回调里先做 JSON 比对，避免引用变化但内容相同时重复触发：

```js
watch(() => props.t0Signal, (next, prev) => {
    if (JSON.stringify(next) === JSON.stringify(prev)) return
    pushTimeline('signal', `T0: ${next.action}`, next.message)
}, { deep: true })
```

### 6.4 自适应轮询间隔

```js
// 交易时段 1s，午休 60s，休市 30s
const interval = (status === 'TRADING' || status === 'PRE') ? 1000
               : status === 'BREAK' ? 60000 : 30000
```

---

## 7. ECharts 集成规范（ChartController）

### 7.1 脱离 Vue 响应式

ECharts 实例必须存在普通变量里，**不能放进 `ref()` 或 `reactive()`**，
否则 Vue Proxy 会破坏 ECharts 内部状态：

```js
// ✅ 正确
let chartCtrl = null
onMounted(() => { chartCtrl = new ChartController(chartRef.value) })
onUnmounted(() => { chartCtrl?.dispose(); chartCtrl = null })

// ❌ 错误
const chartCtrl = ref(null)
```

### 7.2 ChartController 必须调用的方法

```js
chartCtrl.setOption(option)   // 安全更新（内置 downplay/hideTip 防护）
chartCtrl.dispose()           // onUnmounted 必须调用，防内存泄漏
chartCtrl.resize()            // 容器尺寸变化时调用（已内置 ResizeObserver）
```

### 7.3 实时数据强制禁用动画

```js
const safeOption = {
    ...option,
    animation: false,           // 高频更新必须关闭
    hoverLayerThreshold: Infinity,  // 优化 hover 性能
}
```

### 7.4 ECharts 崩溃防护

`setOption` 前先 dispatch downplay/hideTip，防止 hover 状态竞争导致崩溃：

```js
this._chart.dispatchAction({ type: 'downplay' })
this._chart.dispatchAction({ type: 'hideTip' })
// 然后再 setOption
```

出错时调用 `recover()`：`clear()` + 重新 `setOption` 上一次的配置。

---

## 8. 面板组件规范

### 8.1 Panel Section 结构

底部面板每个子面板的标准骨架：

```html
<div class="panel-section">
    <h3>面板标题 (ENGLISH LABEL)</h3>
    <!-- 内容区 -->
    <div class="empty-state" v-if="!data">
        <div class="scanner"></div>
        连接数据流...
    </div>
</div>
```

```css
.panel-section {
    flex: 1; min-width: 240px;
    border-right: 1px solid #333;
    padding: 12px;
    display: flex; flex-direction: column;
}
.panel-section h3 {
    margin: 0 0 12px 0; font-size: 12px;
    color: #666; font-weight: normal;
}
```

### 8.2 Chip / Tag

状态标签（市场状态、股票代码）：

```html
<div class="rp__chip">TRADING</div>
```

```css
.rp__chip {
    font-family: var(--font-mono); font-size: 11px;
    padding: 4px 8px; border-radius: 999px;
    border: 1px solid var(--border);
    color: var(--text-2);
    background: rgba(10,16,22,0.35);
}
```

### 8.3 Block Title（区块标题）

```css
.rp__blockTitle {
    font-size: 11px; color: var(--text-3);
    margin-bottom: 8px;
    text-transform: uppercase; letter-spacing: 1px;
}
```

---

## 9. 数据可视化组件

### 9.1 深度图（Order Book）

用绝对定位背景色块表示量级，不用独立图表库：

```html
<div class="book-row">
    <div class="depth-fill bid-bg" :style="{width: (item.v/maxVol*100)+'%'}"></div>
    <span class="label">买1</span>
    <span class="price text-up">{{ item.p.toFixed(2) }}</span>
    <span class="vol">{{ item.v }}</span>
</div>
```

```css
.depth-fill {
    position: absolute; top:0; bottom:0; right:0;
    opacity: 0.2; z-index: 1;
    transition: width 0.3s ease;   /* 平滑过渡 */
}
```

`maxDepthVol` 用 `computed` 从 bids+asks 中取最大值，保证比例正确。

### 9.2 置信度进度条

```html
<div class="rp__bar">
    <div class="rp__barFill" :style="{ width: confidencePct + '%' }"></div>
</div>
```

```css
.rp__bar { height: 6px; border-radius: 999px; background: rgba(255,255,255,0.08); overflow: hidden; }
.rp__barFill {
    height: 100%;
    background: linear-gradient(90deg, rgba(67,214,255,0.65), rgba(180,107,255,0.75));
    box-shadow: 0 0 12px rgba(67,214,255,0.18);
}
```

### 9.3 风险因子条形图

```html
<div class="rp__factor" v-for="f in factors" :key="f.key">
    <div class="rp__factorName">{{ factorLabel(f.key) }}</div>
    <div class="rp__factorBar">
        <div class="rp__factorFill" :style="{ width: (f.val * 10) + '%' }"></div>
    </div>
    <div class="rp__factorVal">{{ f.val }}/10</div>
</div>
```

Grid 布局：`grid-template-columns: 64px 1fr 52px`

### 9.4 事件时间线

```html
<div class="rp__event" :data-type="e.type">
    <div class="rp__eventMeta">
        <span class="rp__eventDot"></span>
        <span class="rp__eventTime">{{ fmtTime(e.ts) }}</span>
        <span class="rp__eventTitle">{{ e.title }}</span>
    </div>
    <div class="rp__eventDetail">{{ e.detail }}</div>
</div>
```

事件类型颜色映射（通过 `data-type` 驱动）：

| type | dot color | border |
|------|-----------|--------|
| signal | `rgba(62,226,143,0.6)` | success |
| report | `rgba(180,107,255,0.65)` | accent-2 |
| hint | `rgba(67,214,255,0.6)` | accent |
| alert | `rgba(255,84,104,0.72)` | danger |

---

## 10. 动画规范

### 原则
- 交互反馈动画 ≤ 120ms（按钮 hover、焦点切换）
- 状态过渡动画 ≤ 300ms（面板展开、数据更新）
- 循环动画（脉冲、扫描线）用 `animation`，不用 JS 定时器
- 实时数据更新**禁止**动画（ECharts `animation: false`）

### 脉冲指示灯
```css
.pulse-icon { width:6px; height:6px; border-radius:50%; animation: blink 1s infinite; }
.pulse-icon.red  { background:#ff003c; color:#ff003c; }
.pulse-icon.cyan { background:#00f3ff; color:#00f3ff; }
@keyframes blink { 50% { opacity: 0.3; } }
```

### 警报卡片（BUY/SELL 触发）
```css
.flash-alert { animation: alert-pulse 2s infinite; }
@keyframes alert-pulse {
    0%,100% { box-shadow: 0 0 5px rgba(255,0,60,0.1); border-color: rgba(255,0,60,0.5); }
    50%     { box-shadow: 0 0 15px rgba(255,0,60,0.3); border-color: #ff003c; }
}
```

### 扫描线加载
```css
.scan-line { height:2px; background:#00f3ff; box-shadow:0 0 10px #00f3ff; animation: loading-scan 1s infinite alternate; }
@keyframes loading-scan {
    0%   { opacity:0.3; width:20%; }
    100% { opacity:1;   width:60%; }
}
```

### 按钮 Hover
```css
.m-btn:hover {
    transform: translateY(-1px);
    border-color: rgba(67,214,255,0.35);
    box-shadow: 0 0 0 1px rgba(67,214,255,0.08), 0 18px 50px rgba(0,0,0,0.35);
    transition: transform 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
}
```

---

## 11. 空状态规范

数据加载中或无数据时，统一用扫描线占位，不用 spinner 或空白：

```html
<div class="empty-state">
    <div class="scanner"></div>
    连接交易所 L2 数据流...
</div>
```

```css
.empty-state { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#444; font-size:10px; }
.scanner { width:40px; height:1px; background:#00f3ff; box-shadow:0 0 5px #00f3ff; animation:scan 1s infinite alternate; margin-bottom:8px; }
@keyframes scan { from { width:10px; opacity:0.2; } to { width:40px; opacity:1; } }
```

---

## 12. 数字格式化

统一用 `fmt()` 函数，不要在模板里散写 `toFixed`：

```js
function fmt(n) {
    if (n == null || !Number.isFinite(n)) return '--'
    const abs = Math.abs(n)
    if (abs >= 1000) return n.toFixed(0)
    if (abs >= 100)  return n.toFixed(1)
    return n.toFixed(2)
}

function fmtTime(d) {
    return new Date(d).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' })
}
```

---

## 13. 关键位 UX（Proximity Alert）

接近支撑/阻力位时的分级提示（来自 ResearchPanel）：

| 距离 | level | 视觉 |
|------|-------|------|
| ≤ 0.3% | `warn` | 红色边框 + 红色背景 |
| ≤ 0.8% | `hint` | 青色边框 |

冷却时间 60s（可配置），防止同一位置反复推送。
配置持久化到 `localStorage('MOLICA_RP_PROX')`。

---

## 14. AI 分析 Modal

```
遮罩: background: rgba(0,0,0,0.85); backdrop-filter: blur(4px)
卡片: .m-panel.m-panel--strong + max-width: 720px
加载: Hacker 文字滚动（HACKER_TEXTS 数组，每 ~150ms 追加一行）
结果: 雷达图(ECharts) + 文字分析 + 风险因子评分
缓存: localStorage key = MOLICA_REPORT_YYYYMMDD_CODE，TTL 30min，价格偏离 >2% 失效
```

---

## 15. 响应式断点

```css
@media (max-width: 920px) {
    .rp__cardHead { grid-template-columns: 1fr; }
    .rp__levels   { grid-template-columns: 1fr; }
}
```

目前只有一个断点，移动端不是主要场景（终端类应用）。

---

## 16. Do / Don't 速查

| ✅ Do | ❌ Don't |
|-------|---------|
| 颜色用 `var(--accent)` | 组件内写 `color: #43d6ff` |
| 数字用 `--font-mono` | 数字用 UI 字体 |
| 用 `m-panel` class | 重复写 `backdrop-filter` |
| `data-*` 驱动状态样式 | 大量动态 class 绑定 |
| ECharts 存普通变量 | ECharts 存 `ref()` |
| 实时更新关闭 animation | 实时数据开启 ECharts 动画 |
| 涨红跌绿 | 涨绿跌红 |
| 空状态用扫描线 | 空状态留白或用 spinner |
| `requestAnimationFrame` 批量写列表 | 直接 `unshift` 触发布局抖动 |
| 签名去重跳过无效渲染 | 每次轮询都触发响应式更新 |
