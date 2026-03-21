/**
 * 信号表现追踪器
 * 记录每次 BUY/SELL 信号，追踪 5/10/20 根 bar 后的价格变化，统计各信号类型胜率
 * 数据存储在 localStorage，供未来自动校准 BASE_SIGNAL_ACCURACY 使用
 */

const STORAGE_KEY = 'molica_signal_tracker'
const MAX_RECORDS = 500

/**
 * 加载历史记录
 * @returns {Array}
 */
function loadRecords() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    } catch {
        return []
    }
}

/**
 * 保存记录
 * @param {Array} records
 */
function saveRecords(records) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(-MAX_RECORDS)))
}

/**
 * 记录一条新信号
 * @param {Object} signal - t0Signal 对象 { action, confidence, message, signals }
 * @param {string} code   - 股票代码
 * @param {number} entryPrice - 入场价（当前收盘价）
 * @returns {string} recordId
 */
export function recordSignal(signal, code, entryPrice) {
    if (!signal || signal.action === 'HOLD' || !entryPrice) return null

    const record = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        code,
        action: signal.action,
        entryPrice,
        entryTime: new Date().toISOString(),
        confidence: signal.confidence,
        signalNames: (signal.signals || []).map(s => s.name),
        outcomes: {}, // { bar5: pnl%, bar10: pnl%, bar20: pnl% }
        settled: false,
    }

    const records = loadRecords()
    records.push(record)
    saveRecords(records)
    return record.id
}

/**
 * 更新信号结果（在下一次数据更新时调用）
 * @param {string} code - 当前股票代码
 * @param {Array} klineData - 当前完整 K 线数组
 */
export function updateOutcomes(code, klineData) {
    if (!klineData || klineData.length < 5) return

    const records = loadRecords()
    let changed = false

    for (const rec of records) {
        if (rec.settled || rec.code !== code) continue

        // 在 klineData 中找到入场时间对应的 index
        const entryISODate = rec.entryTime.slice(0, 16).replace('T', ' ')
        const entryIdx = klineData.findIndex(bar => String(bar[0]).startsWith(entryISODate.slice(0, 13)))
        if (entryIdx === -1) continue

        const currentIdx = klineData.length - 1
        const barsSinceEntry = currentIdx - entryIdx
        const currentClose = parseFloat(klineData[currentIdx][2])

        const pnl = rec.action === 'BUY'
            ? (currentClose - rec.entryPrice) / rec.entryPrice
            : (rec.entryPrice - currentClose) / rec.entryPrice

        if (barsSinceEntry >= 5  && rec.outcomes.bar5  == null) { rec.outcomes.bar5  = pnl; changed = true }
        if (barsSinceEntry >= 10 && rec.outcomes.bar10 == null) { rec.outcomes.bar10 = pnl; changed = true }
        if (barsSinceEntry >= 20 && rec.outcomes.bar20 == null) {
            rec.outcomes.bar20 = pnl
            rec.settled = true
            changed = true
        }
    }

    if (changed) saveRecords(records)
}

/**
 * 计算各信号类型的胜率统计
 * @param {number} [minSamples=5] - 最少样本数
 * @returns {Object} { [signalName]: { winRate, count, avgPnl } }
 */
export function getSignalStats(minSamples = 5) {
    const records = loadRecords().filter(r => r.outcomes.bar10 != null)
    const stats = {}

    for (const rec of records) {
        const isWin = rec.outcomes.bar10 > 0
        for (const name of rec.signalNames) {
            if (!stats[name]) stats[name] = { wins: 0, count: 0, totalPnl: 0 }
            stats[name].count++
            stats[name].totalPnl += rec.outcomes.bar10
            if (isWin) stats[name].wins++
        }
    }

    const result = {}
    for (const [name, s] of Object.entries(stats)) {
        if (s.count >= minSamples) {
            result[name] = {
                winRate: s.wins / s.count,
                count: s.count,
                avgPnl: s.totalPnl / s.count,
            }
        }
    }
    return result
}

/**
 * 清空所有追踪记录
 */
export function clearTrackerData() {
    localStorage.removeItem(STORAGE_KEY)
}
