<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useMarketData } from '@/composables/useMarketData'
import { useSidebarData } from '@/composables/useSidebarData'
import { useSidebarLayout } from '@/composables/useSidebarLayout'

const router = useRouter()
const route = useRoute()

const {
    watchlist,
    currentCode,
    switchStock,
    removeStock,
} = useMarketData()

const {
    startNewsPolling,
    stopNewsPolling,
} = useSidebarData(currentCode)

const { leftSidebarCollapsed, toggleLeftSidebar } = useSidebarLayout()

const NAV_ITEMS = [
    { name: 'terminal',   label: '终端', icon: '📊' },
    { name: 'screener',   label: '选股', icon: '🔍' },
    { name: 'backtest',   label: '回测', icon: '📈' },
    { name: 'strategies', label: '策略', icon: '⚙️' },
    { name: 'anti-quant', label: '反量化', icon: '🎯' },
]

// 持仓子菜单展开状态
const holdingsExpanded = ref(true)

const toggleHoldings = () => {
    holdingsExpanded.value = !holdingsExpanded.value
}

const selectStock = (code) => {
    switchStock(code)
    if (route.name !== 'terminal') {
        router.push({ name: 'terminal' })
    }
}

onMounted(() => {
    startNewsPolling()
})

onUnmounted(() => {
    stopNewsPolling()
})
</script>

<template>
    <div class="app-shell" :class="{ 'left-collapsed': leftSidebarCollapsed }">
        <!-- Sidebar -->
        <aside class="sidebar" :class="{ collapsed: leftSidebarCollapsed }">
            <div class="brand" :class="{ 'brand--collapsed': leftSidebarCollapsed }">
                <div class="logo">M</div>
                <div v-if="!leftSidebarCollapsed" class="title">MOLICA <span class="tag">QUANT</span></div>
                <button v-if="!leftSidebarCollapsed" class="topbar-toggle" type="button" @click="toggleLeftSidebar" title="收起侧栏">‹</button>
            </div>

            <!-- 页面导航 -->
            <nav class="app-nav" v-if="!leftSidebarCollapsed">
                <RouterLink
                    v-for="item in NAV_ITEMS"
                    :key="item.name"
                    :to="{ name: item.name }"
                    class="app-nav-item"
                    :class="{ active: route.name === item.name }"
                >
                    <span class="nav-icon">{{ item.icon }}</span>
                    <span class="nav-label">{{ item.label }}</span>
                </RouterLink>

                <!-- 持仓（二级菜单） -->
                <div class="app-nav-item app-nav-group" :class="{ expanded: holdingsExpanded }" @click="toggleHoldings">
                    <span class="nav-icon">💼</span>
                    <span class="nav-label">持仓</span>
                    <span class="nav-arrow">{{ holdingsExpanded ? '▾' : '▸' }}</span>
                    <span class="nav-badge" v-if="watchlist.length">{{ watchlist.length }}</span>
                </div>
            </nav>

            <!-- 持仓子菜单 (个股列表) -->
            <div v-if="!leftSidebarCollapsed && holdingsExpanded" class="holdings-list">
                <div
                    v-for="stock in watchlist"
                    :key="stock.code"
                    class="holding-item"
                    :class="{ active: stock.code === currentCode }"
                    @click="selectStock(stock.code)"
                >
                    <div class="holding-info">
                        <span class="holding-name">{{ stock.name || stock.code }}</span>
                        <span class="holding-code">{{ stock.code }}</span>
                    </div>
                    <div class="holding-price" v-if="stock.price">
                        <span class="price-val" :class="stock.price >= (stock.preClose || stock.price) ? 'text-up' : 'text-down'">
                            {{ stock.price.toFixed(2) }}
                        </span>
                        <span class="price-change" v-if="stock.preClose && stock.preClose > 0"
                              :class="stock.price >= stock.preClose ? 'text-up' : 'text-down'">
                            {{ ((stock.price - stock.preClose) / stock.preClose * 100).toFixed(2) }}%
                        </span>
                    </div>
                    <button class="holding-remove" @click.stop="removeStock(stock.code, 'watchlist')" title="移除">×</button>
                </div>
                <div v-if="watchlist.length === 0" class="holdings-empty">暂无持仓</div>
            </div>

            <!-- 折叠模式：图标导航 -->
            <nav class="app-nav app-nav--icon" v-if="leftSidebarCollapsed">
                <RouterLink
                    v-for="item in NAV_ITEMS"
                    :key="item.name"
                    :to="{ name: item.name }"
                    class="app-nav-item app-nav-item--icon"
                    :class="{ active: route.name === item.name }"
                    :title="item.label"
                >
                    {{ item.icon }}
                </RouterLink>
                <div class="app-nav-item app-nav-item--icon" :title="'持仓 (' + watchlist.length + ')'" @click="toggleHoldings">
                    💼
                </div>
                <div class="app-nav-item app-nav-item--icon expand-btn" title="展开侧栏" @click="toggleLeftSidebar">
                    ›
                </div>
            </nav>

            <div v-if="leftSidebarCollapsed" class="sidebar-collapsed-hint">
                <div class="hint-top">侧栏已收起</div>
            </div>
        </aside>

        <!-- 主内容区 -->
        <main class="app-main">
            <RouterView v-slot="{ Component }">
                <KeepAlive include="StockTerminal">
                    <component :is="Component" />
                </KeepAlive>
            </RouterView>
        </main>
    </div>
</template>

<style scoped>
::-webkit-scrollbar { display: none; }
* { -ms-overflow-style: none; scrollbar-width: none; }

.app-shell {
    display: flex;
    height: 100vh;
    width: 100vw;
    box-sizing: border-box;
    background: transparent;
    color: var(--text-2);
    font-family: var(--font-ui);
    overflow: hidden;
    gap: var(--gap-3);
    padding: var(--gap-3);
}

/* Sidebar */
.sidebar {
    width: 300px;
    min-width: 300px;
    flex-shrink: 0;
    transition: width 0.18s ease, min-width 0.18s ease;
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    background: var(--panel);
    box-shadow: var(--shadow-2);
    backdrop-filter: var(--blur);
    border-radius: var(--radius-md);
    overflow: hidden;
}
.sidebar.collapsed {
    width: 56px;
    min-width: 56px;
}

.brand {
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 10px;
    background: linear-gradient(180deg, rgba(67, 214, 255, 0.08), transparent);
    position: relative;
    flex-shrink: 0;
}
.brand--collapsed {
    padding: 14px 0;
    justify-content: center;
}
.logo {
    width: 24px;
    height: 24px;
    background: var(--accent);
    color: #001018;
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 0 1px rgba(67, 214, 255, 0.35), 0 0 18px rgba(67, 214, 255, 0.18);
    border-radius: 8px;
    flex-shrink: 0;
}
.title {
    flex: 1;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 1px;
    white-space: nowrap;
}
.tag {
    font-size: 10px;
    background: rgba(67, 214, 255, 0.1);
    color: rgba(235, 245, 255, 0.9);
    border: 1px solid rgba(67, 214, 255, 0.25);
    padding: 2px 4px;
    margin-left: 6px;
    text-transform: uppercase;
    letter-spacing: 1px;
}
.topbar-toggle {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: 1px solid rgba(120, 180, 255, 0.2);
    background: rgba(0, 0, 0, 0.3);
    color: var(--text-3);
    cursor: pointer;
    font-size: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: all 0.15s;
}
.topbar-toggle:hover {
    border-color: rgba(67, 214, 255, 0.45);
    color: var(--text-1);
}

/* Page navigation */
.app-nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
}
.app-nav--icon {
    padding: 8px 6px;
    align-items: center;
    flex: 1;
}
.app-nav-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 10px;
    border-radius: 6px;
    font-size: 12px;
    color: var(--text-3);
    cursor: pointer;
    text-decoration: none;
    transition: all 0.15s;
    border-left: 2px solid transparent;
}
.app-nav-item:hover { color: var(--text-1); background: rgba(67, 214, 255, 0.06); }
.app-nav-item.active {
    color: var(--accent);
    background: rgba(67, 214, 255, 0.1);
    border-left-color: var(--accent);
}
.app-nav-item--icon {
    justify-content: center;
    padding: 8px;
    font-size: 16px;
    border-left: none;
    border-radius: 6px;
    width: 36px;
}
.nav-icon { font-size: 14px; flex-shrink: 0; }
.nav-label { letter-spacing: 0.5px; text-transform: uppercase; flex: 1; }

.expand-btn {
    margin-top: auto;
    font-size: 18px !important;
    color: var(--text-3);
    font-weight: bold;
}
.expand-btn:hover {
    color: var(--accent);
}

/* 持仓二级菜单头 */
.app-nav-group {
    position: relative;
}
.app-nav-group.expanded {
    color: var(--text-1);
}
.nav-arrow {
    font-size: 10px;
    color: var(--text-3);
    transition: transform 0.15s;
}
.nav-badge {
    font-size: 10px;
    background: rgba(67, 214, 255, 0.15);
    color: var(--accent);
    padding: 1px 6px;
    border-radius: 8px;
    min-width: 18px;
    text-align: center;
}

/* 持仓列表（子菜单） */
.holdings-list {
    flex: 1;
    overflow-y: auto;
    padding: 4px 0;
}
.holding-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px 8px 32px;
    cursor: pointer;
    transition: all 0.15s;
    border-left: 2px solid transparent;
}
.holding-item:hover {
    background: rgba(67, 214, 255, 0.04);
}
.holding-item.active {
    background: rgba(67, 214, 255, 0.08);
    border-left-color: var(--accent);
}
.holding-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
}
.holding-name {
    font-size: 12px;
    color: var(--text-1);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.holding-code {
    font-size: 10px;
    color: var(--text-3);
    font-family: var(--font-mono);
}
.holding-price {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 1px;
}
.price-val {
    font-size: 12px;
    font-family: var(--font-mono);
    font-weight: 600;
}
.price-change {
    font-size: 10px;
    font-family: var(--font-mono);
}
.text-up { color: #ff4d4f; }
.text-down { color: #52c41a; }

.holding-remove {
    opacity: 0;
    width: 18px;
    height: 18px;
    border: none;
    background: none;
    color: var(--text-3);
    font-size: 14px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 3px;
    flex-shrink: 0;
    transition: all 0.15s;
}
.holding-item:hover .holding-remove { opacity: 1; }
.holding-remove:hover {
    color: #ff4d4f;
    background: rgba(255, 77, 79, 0.1);
}

.holdings-empty {
    padding: 20px;
    text-align: center;
    font-size: 12px;
    color: var(--text-3);
}

.sidebar-collapsed-hint {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px 6px;
}
.hint-top {
    font-size: 10px;
    color: var(--text-3);
    writing-mode: vertical-rl;
    opacity: 0.5;
}

/* Main content area */
.app-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}
</style>
