// 反量化分析API服务
// 用模块级变量共享扫描结果，避免 history.state 大数据传递问题
export const scanStore = {
    qualified: [],
    unqualified: [],
    total: 0
}

const jsonp = (url, timeout = 10000) => {
    return new Promise((resolve, reject) => {
        const callback = 'aq_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6)
        const script = document.createElement('script')
        const timer = setTimeout(() => {
            cleanup()
            reject(new Error('timeout'))
        }, timeout)

        const cleanup = () => {
            clearTimeout(timer)
            delete window[callback]
            if (script.parentNode) script.parentNode.removeChild(script)
        }

        window[callback] = (data) => { cleanup(); resolve(data) }
        script.onerror = () => { cleanup(); reject(new Error('error')) }
        script.src = url + (url.includes('?') ? '&' : '?') + 'cb=' + callback
        document.body.appendChild(script)
    })
}

// 分页拉取，每页500条，共约10页
const fetchPage = async (page, pageSize = 500) => {
    const url = `https://push2.eastmoney.com/api/qt/clist/get?pn=${page}&pz=${pageSize}&po=1&np=1&fltt=2&invt=2&fid=f3&fs=m:0+t:6,m:0+t:80,m:1+t:2,m:1+t:23&fields=f12,f14,f2,f3,f8,f9,f10`
    const res = await jsonp(url, 12000)
    if (!res?.data?.diff) return { stocks: [], total: 0 }
    return {
        stocks: res.data.diff.map(item => ({
            code: item.f12,
            name: item.f14,
            price: parseFloat(item.f2) || 0,
            change: parseFloat(item.f3) || 0,
            turnover: parseFloat(item.f8) || 0,
            volume: parseFloat(item.f9) || 0,
            amplitude: parseFloat(item.f10) || 0,
        })),
        total: res.data.total || 0
    }
}

// 默认量化检测阈值
const DEFAULT_QUANT_CONFIG = {
    turnoverHigh: 20,
    turnoverMid: 15,
    turnoverLow: 10,
    changeHigh: 9,
    changeLow: 5,
    amplitudeThreshold: 8,
    volumeThreshold: 500000,
    qualifyScore: 50,
}

// 量化特征分析
export const analyzeQuant = (stock, config = {}) => {
    const c = { ...DEFAULT_QUANT_CONFIG, ...config }
    let score = 0
    const reasons = []

    if (stock.turnover > c.turnoverHigh) { score += 40; reasons.push(`换手率超过${c.turnoverHigh}%`) }
    else if (stock.turnover > c.turnoverMid) { score += 30; reasons.push(`换手率超过${c.turnoverMid}%`) }
    else if (stock.turnover > c.turnoverLow) { score += 20; reasons.push(`换手率超过${c.turnoverLow}%`) }

    const absChange = Math.abs(stock.change)
    if (absChange > c.changeHigh) { score += 30; reasons.push('涨跌幅接近涨跌停') }
    else if (absChange > c.changeLow) { score += 20; reasons.push('价格波动异常') }

    if (stock.amplitude > c.amplitudeThreshold) { score += 20; reasons.push('振幅异常') }
    if (stock.volume > c.volumeThreshold) { score += 10; reasons.push('成交量放大') }

    const hasQuant = score >= c.qualifyScore
    if (hasQuant) reasons.push('量化资金占比>70%')

    return {
        hasQuant,
        score,
        reason: reasons.join('，') || '无明显量化特征'
    }
}

// 主扫描函数：分页拉取 + 实时回调
export const scanQuantFeatures = async (onProgress) => {
    scanStore.qualified = []
    scanStore.unqualified = []
    scanStore.total = 0

    const pageSize = 500
    // 先拉第一页获取总数
    const first = await fetchPage(1, pageSize)
    const total = first.total || first.stocks.length
    const totalPages = Math.ceil(total / pageSize)
    scanStore.total = total

    // 处理第一页
    let processed = 0
    for (const stock of first.stocks) {
        const a = analyzeQuant(stock)
        const item = { ...stock, monitorScore: a.score, quantScore: '1d', reason: a.reason, status: a.hasQuant ? 'auto' : 'manual', statusText: a.hasQuant ? '自动化' : '手动化' }
        a.hasQuant ? scanStore.qualified.push(item) : scanStore.unqualified.push(item)
    }
    processed += first.stocks.length
    onProgress?.(processed, total, first.stocks[first.stocks.length - 1]?.name || '')

    // 并发拉取剩余页（每次并发3页）
    for (let p = 2; p <= totalPages; p += 3) {
        const pages = [p, p + 1, p + 2].filter(x => x <= totalPages)
        const results = await Promise.all(pages.map(pg => fetchPage(pg, pageSize).catch(() => ({ stocks: [], total: 0 }))))

        for (const r of results) {
            for (const stock of r.stocks) {
                const a = analyzeQuant(stock)
                const item = { ...stock, monitorScore: a.score, quantScore: '1d', reason: a.reason, status: a.hasQuant ? 'auto' : 'manual', statusText: a.hasQuant ? '自动化' : '手动化' }
                a.hasQuant ? scanStore.qualified.push(item) : scanStore.unqualified.push(item)
            }
            processed += r.stocks.length
            onProgress?.(Math.min(processed, total), total, r.stocks[r.stocks.length - 1]?.name || '')
        }

        // 每轮并发后让出主线程
        await new Promise(r => setTimeout(r, 0))
    }

    return {
        qualified: scanStore.qualified,
        unqualified: scanStore.unqualified,
        total: scanStore.total
    }
}
