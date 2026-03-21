/**
 * Generate synthetic OHLCV kline data for testing.
 * @param {number} n - Number of bars to generate
 * @returns {Array} [[date, open, close, high, low, vol], ...]
 */
export function makeKline(n = 60) {
    const data = []
    let price = 10.0
    for (let i = 0; i < n; i++) {
        const change = (Math.random() - 0.48) * 0.3
        const open = price
        const close = price + change
        const high = Math.max(open, close) + Math.random() * 0.1
        const low = Math.min(open, close) - Math.random() * 0.1
        const vol = 1000 + Math.floor(Math.random() * 5000)
        const date = `2024-01-${String(i + 1).padStart(2, '0')}`
        data.push([date, open, close, high, low, vol])
        price = close
    }
    return data
}

/**
 * Generate kline data from specific close prices (for deterministic tests).
 * @param {number[]} closes - Array of close prices
 * @returns {Array} [[date, open, close, low, high, vol], ...]
 */
export function makeKlineFromCloses(closes) {
    return closes.map((c, i) => [
        `2024-01-${String(i + 1).padStart(2, '0')}`,
        c, c, c, c, 1000,
    ])
}
