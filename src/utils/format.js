/**
 * Shared formatting utilities for stock data display
 */

export const formatNum = (v) => (typeof v === 'number' ? v.toFixed(2) : '--')

/**
 * Format a number for price display.
 * >= 1000 → 0 decimals, >= 100 → 1 decimal, else 2 decimals. Returns '--' for non-finite.
 */
export function fmt(n) {
    if (n == null || !Number.isFinite(n)) return '--'
    const abs = Math.abs(n)
    if (abs >= 1000) return n.toFixed(0)
    if (abs >= 100) return n.toFixed(1)
    return n.toFixed(2)
}

/**
 * Coerce a value to a finite number, returning null on failure.
 */
export function asNumber(n) {
    const x = typeof n === 'string' ? parseFloat(n) : Number(n)
    return Number.isFinite(x) ? x : null
}

export const getDeltaClass = (curr, pre) => {
  if (!curr || !pre) return ''
  return curr >= pre ? 'text-up' : 'text-down'
}

export const getPercent = (curr, pre) => {
  if (!curr || !pre) return '0.00%'
  const p = ((curr - pre) / pre) * 100
  return (p > 0 ? '+' : '') + p.toFixed(2) + '%'
}

/**
 * K 线数据标准化工厂函数
 * 统一不同数据源的字段格式为: [time, open, close, low, high, vol, avg?]
 */

/**
 * 标准化分时数据 (来自 fetchMinData / fetchHistoryMinData)
 * 输入: {time, price, vol, avg}
 * 输出: [time, open, close, low, high, vol, avg]
 */
export const normalizeMinData = (minDataArray) => {
  return minDataArray.map((item) => [
    item.time,
    item.price, // open
    item.price, // close
    item.price, // low
    item.price, // high
    item.vol,
    item.avg, // index 6
  ])
}

/**
 * 标准化 K 线数据 (来自 fetchKlineData)
 * 输入: [date, open, close, high, low, vol]
 * 输出: [time, open, close, low, high, vol]
 * 注意: 原始数据 index 3 是 high, index 4 是 low，需要交换
 */
export const normalizeKlineData = (klineDataArray) => {
  return klineDataArray.map((d) => [
    d[0], // time
    d[1], // open
    d[2], // close
    d[4], // low (from index 4)
    d[3], // high (from index 3)
    d[5], // vol
  ])
}
