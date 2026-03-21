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
]

export default createRouter({
    history: createWebHashHistory(),
    routes,
})
