# Molica Design System — MASTER

> Generated via ui-ux-pro-max skill (Priority 1→10 framework)
> Product: Fintech Quantitative Terminal | Stack: Vue 3 + ECharts | Platform: Desktop Web

---

## Product Profile

| Dimension | Value |
|-----------|-------|
| Product Type | Tool + Fintech — quantitative trading terminal |
| Target Users | Individual investors / quant traders, desktop-first |
| Style | Dark mode · Data-dense · Cyberpunk HUD · Real-time |
| Primary Action | One per screen — AI Risk Analysis button |
| Density | High — information density is a feature, not a bug |

---

## P1 · Style System

### Chosen Style: Dark Glassmorphism + HUD Terminal

Rationale (`style-match` rule):
- Fintech + dark mode → glassmorphism panels with subtle blur
- Real-time data → HUD aesthetic with scan-line texture
- Professional tool → no decorative gradients, data is the hero

### Anti-patterns (`effects-match-style`)
- No clay / neumorphism (too soft for financial data)
- No bright/pastel color schemes
- No emoji as icons — use monochrome SVG only
- No mixing flat and skeuomorphic in the same hierarchy level

---

## P2 · Color Tokens (`color-semantic`)

All colors MUST use CSS variables. No raw hex in components.

### Surfaces
```css
--bg-0: #05080a
--bg-1: #070c10
--bg-2: #0b1218
--panel: rgba(10,16,22,0.78)
--panel-strong: rgba(10,16,22,0.92)
```

### Borders & Glow
```css
--border: rgba(120,180,255,0.12)
--border-strong: rgba(120,180,255,0.22)
--glow-cyan: rgba(64,214,255,0.18)
--glow-magenta: rgba(255,77,255,0.1)
```

### Text Hierarchy (`text-styles-system`)
```css
--text-1: rgba(235,245,255,0.92)   /* headings, key numbers */
--text-2: rgba(235,245,255,0.72)   /* body, default */
--text-3: rgba(235,245,255,0.52)   /* labels, timestamps */
```

### Semantic Accents
```css
--accent:   #43d6ff   /* primary — focus, links, selected */
--accent-2: #b46bff   /* secondary highlight */
--success:  #3ee28f   /* profit, positive */
--warning:  #ffcc66   /* caution */
--danger:   #ff5468   /* loss, critical alert */
```

### A-Share Market Colors (BUSINESS RULE — never change)
```css
--color-up:   #ff3333   /* 涨 = Red */
--color-down: #00cc00   /* 跌 = Green */
```

### Contrast Compliance (`color-accessible-pairs` WCAG AA)
| Pair | Ratio | Status |
|------|-------|--------|
| --text-1 on --bg-0 | ~14:1 | AAA |
| --text-2 on --bg-0 | ~9:1  | AAA |
| --text-3 on --bg-0 | ~5:1  | AA  |
| --accent on --bg-0 | ~7:1  | AAA |
| --danger on --bg-0 | ~5:1  | AA  |

---

## P3 · Typography (`number-tabular`, `text-styles-system`)

```css
--font-ui:   "Rajdhani", "Segoe UI", sans-serif
--font-mono: "Share Tech Mono", monospace
```

Rules:
- ALL prices, volumes, timestamps, percentages → `font-family: var(--font-mono)`
- Panel section titles: `12px · uppercase · letter-spacing: 1px · var(--text-3)`
- Signal labels (BUY/SELL): `22–24px · weight 800 · letter-spacing: 2px`

| Role | Size | Weight | Font |
|------|------|--------|------|
| Signal action | 22–24px | 800 | mono |
| Section heading | 12px | 400 | ui |
| Body / analysis | 12px | 400 | ui |
| Data label | 11px | 400 | mono |
| Timestamp | 11px | 400 | mono |
| Micro label | 10px | 400 | ui |

---

## P4 · Spacing & Layout (`spacing-scale`)

```css
--gap-1: 8px    --gap-2: 12px    --gap-3: 16px    --gap-4: 20px
--radius-sm: 8px    --radius-md: 12px
```

### Z-Index Scale (`z-index-management`)
```css
--z-base: 0  --z-panel: 10  --z-sticky: 20
--z-dock: 40  --z-modal: 100  --z-tooltip: 200  --z-overlay: 1000
```

### Layout Structure
```
TopBar (fixed)
├── Left Sidebar (collapsible)
├── Chart Area (flex-grow: 1)
│   └── Bottom Panel (~180px)
└── Right Dock (collapsible, 360px)
```

---

## P5 · Animation (`duration-timing`, `transform-performance`)

| Type | Duration | Easing |
|------|----------|--------|
| Button hover | 120ms | ease |
| Panel collapse | 250ms | ease-out |
| Modal enter | 200ms | ease-out |
| Modal exit | 140ms | ease-in |
| Alert pulse (loop) | 2000ms | ease-in-out |
| Scan line (loop) | 1000ms | alternate |
| Data bar width | 300ms | ease |

Rules:
- `transform-performance`: only animate `transform` and `opacity`
- `no-blocking-animation`: ECharts `animation: false` always for real-time
- `reduced-motion`: add `@media (prefers-reduced-motion: reduce)` to disable all loops
- `exit-faster-than-enter`: modal exit 140ms < enter 200ms
- `excessive-motion`: max 1–2 animated elements per view

---

## P6 · Component Primitives

### Glass Panel
```css
/* .m-panel */
background: var(--panel);
border: 1px solid var(--border);
border-radius: var(--radius-md);
backdrop-filter: blur(10px);
box-shadow: 0 10px 22px rgba(0,0,0,0.3);
```

### Button States (`loading-buttons`, `disabled-states`)
- Default: semi-transparent + `--border`
- Hover: `translateY(-1px)` + cyan glow
- Disabled: `opacity: 0.38` + `cursor: not-allowed` + `pointer-events: none`
- Loading: spinner visible + button disabled

### Input States
- Focus: `border-color: rgba(67,214,255,0.4)` + `box-shadow: 0 0 0 3px rgba(67,214,255,0.1)`
- Error: `border-color: var(--danger)` + error text below (`error-placement`)

---

## P7 · Data Visualization (`chart-type`, `tooltip-on-interact`)

| Data | Chart | Impl |
|------|-------|------|
| Intraday price | Line (分时) | ECharts |
| OHLCV | Candlestick + Volume | ECharts |
| MA / BOLL overlay | Line series | ECharts |
| MACD / KDJ | Bar + Line sub-chart | ECharts |
| Risk factors | Horizontal bars | CSS only |
| Confidence | Progress bar | CSS only |
| Order book depth | Absolute fill bars | CSS only |

### ECharts Mandatory Config
```js
// Init
echarts.init(el, 'dark', { renderer: 'canvas', useDirtyRect: true })

// Every setOption
{ animation: false, hoverLayerThreshold: Infinity }

// Before setOption
chart.dispatchAction({ type: 'downplay' })
chart.dispatchAction({ type: 'hideTip' })
```

### Accessibility (`color-guidance`, `tooltip-keyboard`)
- Volume bars: add opacity 0.7 to reduce red/green intensity
- All series must have tooltip with exact values + units
- Crosshair axis pointer enabled on all charts

---

## P8 · Feedback & Loading (`loading-states`, `empty-states`)

| Duration | Pattern |
|----------|---------|
| < 300ms | No indicator |
| 300ms–1s | Scan-line animation |
| > 1s | Hacker text scroll (AI analysis) |
| Polling | Silent — no indicator unless error |

### Empty State (always use, never leave blank)
```html
<div class="empty-state">
  <div class="scanner"></div>
  连接数据流...
</div>
```

### Alert Hierarchy
| Level | Visual | Trigger |
|-------|--------|---------|
| WARN | Red pulse border + flash-alert | BUY/SELL signal |
| HINT | Cyan border | Near support/resistance |
| INFO | Default border | AI report ready |
| NEUTRAL | Dimmed | HOLD |

---

## P9 · State Persistence (`state-preservation`)

```
localStorage keys:
  MOLICA_LEFT_SIDEBAR          → { collapsed: boolean }
  MOLICA_RIGHT_DOCK            → { collapsed: boolean }
  MOLICA_RP_PROX               → { warnPct, hintPct, cooldownSec }
  MOLICA_REPORT_YYYYMMDD_CODE  → { report, timestamp, refPrice }
    TTL: 30 min | Invalidate if price deviation > 2%
  molica_watchlist             → Stock[]
  molica_holdings              → Holding[]
```

Primary Action Rule (`primary-action`): one CTA per view.
- Terminal → "AI 风险分析"
- Position modal → "保存"

---

## P10 · UX Audit — Issues Found

| Priority | Issue | Rule | File |
|----------|-------|------|------|
| HIGH | Hardcoded `#ff3333`, `#00f3ff` in component style | `color-semantic` | OrderBook.vue, SignalDashboard.vue |
| HIGH | No `aria-label` on collapse toggle buttons | `aria-labels` | StockTerminal.vue |
| HIGH | AI button not disabled during analysis | `loading-buttons` | StockTerminal.vue |
| HIGH | No `cursor: pointer` on stock list items | `cursor-pointer` | StockTerminal.vue |
| MEDIUM | No `prefers-reduced-motion` support | `reduced-motion` | theme.css |
| MEDIUM | `alert-pulse` runs forever even when HOLD | `excessive-motion` | SignalDashboard.vue |
| MEDIUM | Hacker timer at 50ms interval — main thread pressure | `main-thread-budget` | StockTerminal.vue |
| MEDIUM | No keyboard navigation for stock list | `keyboard-nav` | StockTerminal.vue |
| LOW | Volume axis missing units in tooltip | `axis-labels` | ChartController.js |
| LOW | Panel h3 uses hardcoded `color: #666` | `color-semantic` | OrderBook.vue |

---

## Pre-Delivery Checklist

### Visual
- [ ] All colors use CSS variables (no raw hex in components)
- [ ] Numbers/prices use `--font-mono`
- [ ] A-share up=red / down=green consistently applied
- [ ] ECharts instance in plain `let`, not `ref()`

### Interaction
- [ ] AI button disabled + spinner during analysis
- [ ] All clickable elements have `cursor: pointer`
- [ ] Collapse toggles have `aria-label`
- [ ] Empty states show scan-line, not blank

### Performance
- [ ] ECharts `animation: false` on all real-time charts
- [ ] Polling deduplication via signature check active
- [ ] `requestAnimationFrame` for timeline list updates
- [ ] `chartCtrl.dispose()` in `onUnmounted`

### Accessibility
- [ ] `@media (prefers-reduced-motion: reduce)` disables loops
- [ ] Contrast >= 4.5:1 for all text (verified in P2)
- [ ] Error states include recovery path
