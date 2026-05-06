import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
    {
        path: '/',
        name: 'terminal',
        component: () => import('@/views/TerminalView.vue'),
        meta: { title: '终端', icon: '📊' },
    },
    {
        path: '/screener',
        name: 'screener',
        component: () => import('@/views/ScreenerView.vue'),
        meta: { title: '选股', icon: '🔍' },
    },
    {
        path: '/backtest',
        name: 'backtest',
        component: () => import('@/views/BacktestView.vue'),
        meta: { title: '回测', icon: '📈' },
    },
    {
        path: '/strategies',
        name: 'strategies',
        component: () => import('@/views/StrategyView.vue'),
        meta: { title: '策略', icon: '⚙️' },
    },
    {
        path: '/anti-quant',
        name: 'anti-quant',
        component: () => import('@/views/AntiQuantView.vue'),
        meta: { title: '反量化', icon: '🎯' },
    },
    {
        path: '/anti-quant/qualified',
        name: 'anti-quant-qualified',
        component: () => import('@/views/AntiQuantDetailsView.vue'),
        meta: { title: '符合量化公式', icon: '🎯' },
    },
    {
        path: '/anti-quant/unqualified',
        name: 'anti-quant-unqualified',
        component: () => import('@/views/AntiQuantDetailsView.vue'),
        meta: { title: '无明显量化特征', icon: '🎯' },
    },
]

export default createRouter({
    history: createWebHashHistory(),
    routes,
})
