<template>
    <div class="aq-header">
        <div class="aq-logo" @click="$emit('go-home')">
            <div class="aq-logo-square"></div>
            <div class="aq-logo-bars">
                <div class="aq-bar aq-bar-1"></div>
                <div class="aq-bar aq-bar-2"></div>
                <div class="aq-bar aq-bar-3"></div>
            </div>
        </div>
        <div class="aq-search">
            <div class="aq-search-wrap">
                <input
                    type="text"
                    v-model="query"
                    placeholder="输入代码/拼音搜索"
                    class="aq-search-input"
                    @input="onInput"
                    @focus="showDropdown = true"
                    @blur="hideDropdown"
                />
                <div v-if="showDropdown && results.length > 0" class="aq-search-dropdown">
                    <div
                        v-for="s in results"
                        :key="s.code"
                        class="aq-search-item"
                        @mousedown.prevent="selectStock(s)"
                    >
                        <span class="aq-search-item-code">{{ s.code }}</span>
                        <span class="aq-search-item-name">{{ s.name }}</span>
                    </div>
                </div>
            </div>
            <button class="aq-search-btn" @click="$emit('analyze', query)">开始分析</button>
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import { useAntiQuant } from '@/composables/useAntiQuant'

const emit = defineEmits(['analyze', 'select-stock', 'go-home'])
const { doSearch } = useAntiQuant()

const query = ref('')
const results = ref([])
const showDropdown = ref(false)
let searchTimer = null

const onInput = () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(async () => {
        if (query.value.trim().length >= 1) {
            results.value = await doSearch(query.value)
        } else {
            results.value = []
        }
    }, 300)
}

const selectStock = (stock) => {
    query.value = stock.code
    showDropdown.value = false
    results.value = []
    emit('select-stock', stock)
}

const hideDropdown = () => {
    setTimeout(() => { showDropdown.value = false }, 200)
}
</script>

<style scoped>
.aq-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 24px;
    background: rgba(0, 0, 0, 0.3);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    flex-shrink: 0;
}
.aq-logo {
    display: flex;
    align-items: center;
    gap: 12px;
    cursor: pointer;
}
.aq-logo-square {
    width: 24px;
    height: 24px;
    background: #fff;
    border-radius: 4px;
}
.aq-logo-bars {
    display: flex;
    gap: 4px;
}
.aq-bar {
    width: 18px;
    height: 24px;
    border-radius: 2px;
}
.aq-bar-1 { background: #52c41a; }
.aq-bar-2 { background: #73d13d; }
.aq-bar-3 { background: #95de64; }
.aq-search {
    display: flex;
    gap: 12px;
}
.aq-search-wrap {
    position: relative;
}
.aq-search-input {
    width: 280px;
    padding: 8px 16px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    color: #fff;
    font-size: 13px;
}
.aq-search-btn {
    padding: 8px 24px;
    background: #52c41a;
    border: none;
    border-radius: 4px;
    color: #000;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}
.aq-search-btn:hover { background: #73d13d; }
.aq-search-dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    background: #1a1f2e;
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 0 0 4px 4px;
    max-height: 240px;
    overflow-y: auto;
    z-index: 100;
}
.aq-search-item {
    padding: 8px 16px;
    display: flex;
    gap: 12px;
    cursor: pointer;
    font-size: 13px;
}
.aq-search-item:hover { background: rgba(82, 196, 26, 0.1); }
.aq-search-item-code {
    color: rgba(255, 255, 255, 0.65);
    font-family: var(--font-mono);
    min-width: 60px;
}
.aq-search-item-name { color: #fff; }
</style>
