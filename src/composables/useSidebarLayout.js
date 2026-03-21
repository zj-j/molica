import { ref, reactive, watch } from 'vue'

/**
 * useSidebarLayout
 * 左侧边栏和右侧面板的折叠状态 + localStorage 持久化（单例模式）
 */

// --- 模块级单例 refs ---

const leftSidebarCollapsed = ref(false)
try {
    const raw = localStorage.getItem('MOLICA_LEFT_SIDEBAR')
    if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && typeof parsed.collapsed === 'boolean') {
            leftSidebarCollapsed.value = parsed.collapsed
        }
    }
} catch { /* ignore */ }

const rightDock = reactive({
    collapsed: false,
    width: 360,
})
try {
    const raw = localStorage.getItem('MOLICA_RIGHT_DOCK')
    if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') {
            if (typeof parsed.collapsed === 'boolean') rightDock.collapsed = parsed.collapsed
        }
    }
} catch { /* ignore */ }

// --- 持久化（只注册一次）---

watch(leftSidebarCollapsed, (v) => {
    try { localStorage.setItem('MOLICA_LEFT_SIDEBAR', JSON.stringify({ collapsed: !!v })) } catch { /* ignore */ }
})

watch(() => rightDock.collapsed, (collapsed) => {
    try { localStorage.setItem('MOLICA_RIGHT_DOCK', JSON.stringify({ collapsed })) } catch { /* ignore */ }
})

// --- 操作函数 ---

function toggleLeftSidebar() {
    leftSidebarCollapsed.value = !leftSidebarCollapsed.value
}

function toggleRightDock() {
    rightDock.collapsed = !rightDock.collapsed
}

export function useSidebarLayout() {
    return {
        leftSidebarCollapsed,
        rightDock,
        toggleLeftSidebar,
        toggleRightDock,
    }
}
