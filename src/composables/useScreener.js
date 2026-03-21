import { ref, computed } from 'vue'
import { fetchScreenerList, fetchIndustryList, fetchIndustryStocks } from '@/services/stockApi'

/**
 * useScreener
 * 量化选股页面的数据管理 composable
 */
export function useScreener() {
    // --- 筛选条件 ---
    const filters = ref({
        market: '',          // 'SH' | 'SZ' | ''
        industry: '',        // 行业板块代码 (如 'BK0477')
        minPe: '',
        maxPe: '',
        sortField: 'vol',
        sortOrder: 'desc',
    })

    // --- 分页 ---
    const currentPage = ref(1)
    const pageSize = ref(50)
    const totalCount = ref(0)

    // --- 结果 ---
    const rawResults = ref([])
    const loading = ref(false)
    const searched = ref(false)

    // --- 行业列表（缓存）---
    const industries = ref([])
    const industriesLoaded = ref(false)

    const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / pageSize.value)))

    // 前端过滤 PE 区间
    const filteredResults = computed(() => {
        let list = rawResults.value
        const minPe = filters.value.minPe ? parseFloat(filters.value.minPe) : null
        const maxPe = filters.value.maxPe ? parseFloat(filters.value.maxPe) : null

        if (minPe !== null || maxPe !== null) {
            list = list.filter(s => {
                if (s.pe === null) return false
                if (minPe !== null && s.pe < minPe) return false
                if (maxPe !== null && s.pe > maxPe) return false
                return true
            })
        }
        return list
    })

    // --- 行业列表加载 ---
    const loadIndustries = async () => {
        if (industriesLoaded.value) return
        try {
            industries.value = await fetchIndustryList()
            industriesLoaded.value = true
        } catch (e) {
            console.warn('[Screener] loadIndustries failed:', e)
        }
    }

    // --- 搜索 ---
    const search = async (page = 1) => {
        loading.value = true
        searched.value = true
        currentPage.value = page

        try {
            let result
            if (filters.value.industry) {
                result = await fetchIndustryStocks(
                    filters.value.industry,
                    page,
                    pageSize.value,
                )
            } else {
                result = await fetchScreenerList({
                    market: filters.value.market,
                    page,
                    pageSize: pageSize.value,
                    sortField: filters.value.sortField,
                    sortOrder: filters.value.sortOrder,
                })
            }
            totalCount.value = result.total
            rawResults.value = result.list
        } catch (e) {
            console.warn('[Screener] search failed:', e)
            rawResults.value = []
            totalCount.value = 0
        } finally {
            loading.value = false
        }
    }

    const changePage = (page) => {
        if (page < 1 || page > totalPages.value) return
        search(page)
    }

    const changeSort = (field) => {
        if (filters.value.sortField === field) {
            filters.value = {
                ...filters.value,
                sortOrder: filters.value.sortOrder === 'desc' ? 'asc' : 'desc',
            }
        } else {
            filters.value = { ...filters.value, sortField: field, sortOrder: 'desc' }
        }
        search(1)
    }

    const resetFilters = () => {
        filters.value = {
            market: '',
            industry: '',
            minPe: '',
            maxPe: '',
            sortField: 'vol',
            sortOrder: 'desc',
        }
        rawResults.value = []
        searched.value = false
        currentPage.value = 1
        totalCount.value = 0
    }

    return {
        filters,
        currentPage,
        pageSize,
        totalCount,
        totalPages,
        filteredResults,
        loading,
        searched,
        industries,
        loadIndustries,
        search,
        changePage,
        changeSort,
        resetFilters,
    }
}
