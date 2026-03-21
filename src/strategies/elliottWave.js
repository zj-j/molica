/**
 * 波浪理论策略 - 简化波浪计数 + 斐波那契目标
 */

import { calculateATR } from '@/utils/indicators'

/**
 * 根据 ATR 计算自适应 zigzag 阈值
 * 分钟级数据通常 0.5-2%，日线数据通常 3-8%
 */
function adaptiveThreshold(klineData) {
  if (!klineData || klineData.length < 15) return 0.03
  const atrData = calculateATR(klineData, 14)
  const lastATR = atrData[atrData.length - 1]
  const lastClose = parseFloat(klineData[klineData.length - 1][2])
  if (!lastATR || !lastClose) return 0.03
  const atrPercent = lastATR / lastClose
  return Math.max(0.005, Math.min(0.08, 3 * atrPercent))
}

/**
 * ZigZag算法 - 识别显著转折点
 * @param {Array} klineData
 * @param {number} threshold - 转折阈值百分比 (默认5%)
 * @returns {Array} [{ index, price, type: 'HIGH'|'LOW' }]
 */
export function zigzag(klineData, threshold = 0.05) {
  if (!klineData || klineData.length < 5) return []

  const pivots = []
  let lastPivot = null
  let lastDir = 0 // 1=up, -1=down

  for (let i = 0; i < klineData.length; i++) {
    const high = parseFloat(klineData[i][3])
    const low = parseFloat(klineData[i][4])

    if (!lastPivot) {
      lastPivot = { index: i, price: high, type: 'HIGH' }
      pivots.push({ ...lastPivot })
      continue
    }

    if (lastDir >= 0) {
      // 寻找更高的高点或反转
      if (high > lastPivot.price) {
        lastPivot.price = high
        lastPivot.index = i
        lastPivot.type = 'HIGH'
        pivots[pivots.length - 1] = { ...lastPivot }
      } else if ((lastPivot.price - low) / lastPivot.price >= threshold) {
        lastPivot = { index: i, price: low, type: 'LOW' }
        pivots.push({ ...lastPivot })
        lastDir = -1
      }
    } else {
      // 寻找更低的低点或反转
      if (low < lastPivot.price) {
        lastPivot.price = low
        lastPivot.index = i
        lastPivot.type = 'LOW'
        pivots[pivots.length - 1] = { ...lastPivot }
      } else if ((high - lastPivot.price) / lastPivot.price >= threshold) {
        lastPivot = { index: i, price: high, type: 'HIGH' }
        pivots.push({ ...lastPivot })
        lastDir = 1
      }
    }
  }

  return pivots
}

/**
 * 波浪计数 - 匹配5浪推动结构
 * @param {Array} pivots - zigzag转折点
 * @returns {Object|null} { waves: [{start, end, startPrice, endPrice}], type: 'IMPULSE_UP'|'IMPULSE_DOWN' }
 */
export function countWaves(pivots) {
  if (pivots.length < 6) return null

  // 尝试从最近的转折点向前匹配5浪
  // 上升5浪：LOW-HIGH-LOW-HIGH-LOW-HIGH (起点LOW)
  // 下降5浪：HIGH-LOW-HIGH-LOW-HIGH-LOW (起点HIGH)

  const recent = pivots.slice(-7) // 取最近7个点尝试匹配

  // 尝试上升推动浪
  const upResult = matchImpulseUp(recent)
  if (upResult) return upResult

  // 尝试下降推动浪
  const downResult = matchImpulseDown(recent)
  if (downResult) return downResult

  return null
}

function matchImpulseUp(pivots) {
  // 找 LOW-HIGH-LOW-HIGH-LOW-HIGH 序列
  for (let start = 0; start <= pivots.length - 6; start++) {
    const p = pivots.slice(start, start + 6)
    if (p[0].type !== 'LOW') continue

    // 验证交替
    const valid = p[0].type === 'LOW' && p[1].type === 'HIGH' &&
      p[2].type === 'LOW' && p[3].type === 'HIGH' &&
      p[4].type === 'LOW' && p[5].type === 'HIGH'
    if (!valid) continue

    const w1 = p[1].price - p[0].price
    const w2 = p[1].price - p[2].price
    const w3 = p[3].price - p[2].price
    const w4 = p[3].price - p[4].price
    const w5 = p[5].price - p[4].price

    // 规则：W3不能是最短推动浪
    if (w3 <= 0) continue
    if (w3 < w1 && w3 < w5) continue

    // W4不能进入W1价格区间
    if (p[4].price < p[1].price) continue

    // W2不能超过W1起点
    if (p[2].price < p[0].price) continue

    return {
      type: 'IMPULSE_UP',
      waves: [
        { num: 1, startPrice: p[0].price, endPrice: p[1].price, startIdx: p[0].index, endIdx: p[1].index },
        { num: 2, startPrice: p[1].price, endPrice: p[2].price, startIdx: p[1].index, endIdx: p[2].index },
        { num: 3, startPrice: p[2].price, endPrice: p[3].price, startIdx: p[2].index, endIdx: p[3].index },
        { num: 4, startPrice: p[3].price, endPrice: p[4].price, startIdx: p[3].index, endIdx: p[4].index },
        { num: 5, startPrice: p[4].price, endPrice: p[5].price, startIdx: p[4].index, endIdx: p[5].index },
      ],
    }
  }
  return null
}

function matchImpulseDown(pivots) {
  for (let start = 0; start <= pivots.length - 6; start++) {
    const p = pivots.slice(start, start + 6)
    if (p[0].type !== 'HIGH') continue

    const valid = p[0].type === 'HIGH' && p[1].type === 'LOW' &&
      p[2].type === 'HIGH' && p[3].type === 'LOW' &&
      p[4].type === 'HIGH' && p[5].type === 'LOW'
    if (!valid) continue

    const w1 = p[0].price - p[1].price
    const w2 = p[2].price - p[1].price
    const w3 = p[2].price - p[3].price
    const w4 = p[4].price - p[3].price
    const w5 = p[4].price - p[5].price

    if (w3 <= 0) continue
    if (w3 < w1 && w3 < w5) continue
    if (p[4].price > p[1].price) continue
    if (p[2].price > p[0].price) continue

    return {
      type: 'IMPULSE_DOWN',
      waves: [
        { num: 1, startPrice: p[0].price, endPrice: p[1].price, startIdx: p[0].index, endIdx: p[1].index },
        { num: 2, startPrice: p[1].price, endPrice: p[2].price, startIdx: p[1].index, endIdx: p[2].index },
        { num: 3, startPrice: p[2].price, endPrice: p[3].price, startIdx: p[2].index, endIdx: p[3].index },
        { num: 4, startPrice: p[3].price, endPrice: p[4].price, startIdx: p[3].index, endIdx: p[4].index },
        { num: 5, startPrice: p[4].price, endPrice: p[5].price, startIdx: p[4].index, endIdx: p[5].index },
      ],
    }
  }
  return null
}

/**
 * 斐波那契目标价
 */
export function fibonacciTargets(waveResult) {
  if (!waveResult || !waveResult.waves) return null

  const w = waveResult.waves
  const w1Len = Math.abs(w[0].endPrice - w[0].startPrice)

  if (waveResult.type === 'IMPULSE_UP') {
    return {
      wave2Retrace38: w[0].endPrice - w1Len * 0.382,
      wave2Retrace62: w[0].endPrice - w1Len * 0.618,
      wave3Target162: w[1].endPrice + w1Len * 1.618,
      wave3Target262: w[1].endPrice + w1Len * 2.618,
    }
  }

  return {
    wave2Retrace38: w[0].endPrice + w1Len * 0.382,
    wave2Retrace62: w[0].endPrice + w1Len * 0.618,
    wave3Target162: w[1].endPrice - w1Len * 1.618,
    wave3Target262: w[1].endPrice - w1Len * 2.618,
  }
}

/**
 * 判断当前处于哪一浪并生成信号
 */
export function identifyCurrentWave(klineData, waveResult) {
  const signals = []
  if (!waveResult || !waveResult.waves || !klineData.length) return signals

  const lastIdx = klineData.length - 1
  const price = parseFloat(klineData[lastIdx][2])
  const w = waveResult.waves
  const lastWave = w[w.length - 1]

  // 判断当前价格在哪一浪之后
  if (lastIdx >= lastWave.endIdx) {
    // 5浪已完成 → 可能进入调整
    if (waveResult.type === 'IMPULSE_UP') {
      signals.push({
        name: 'WAVE5_TOP_SELL', direction: 'SELL',
        strength: 0.65,
        detail: `波浪5浪顶(${lastWave.endPrice.toFixed(2)},注意调整)`,
      })
    } else {
      signals.push({
        name: 'WAVEC_DECLINE_SELL', direction: 'SELL',
        strength: 0.6,
        detail: `下跌5浪末端(${lastWave.endPrice.toFixed(2)})`,
      })
    }
    return signals
  }

  // 在W2底部区域
  if (w.length >= 2 && lastIdx >= w[1].startIdx && lastIdx <= w[1].endIdx) {
    if (waveResult.type === 'IMPULSE_UP') {
      const fib = fibonacciTargets(waveResult)
      if (fib && price <= fib.wave2Retrace62) {
        signals.push({
          name: 'WAVE2_BOTTOM_BUY', direction: 'BUY',
          strength: 0.65,
          stopPrice: w[0].startPrice * 0.99,
          detail: `波浪2浪底(回撤至${price.toFixed(2)},Fib62%=${fib.wave2Retrace62.toFixed(2)})`,
        })
      }
    }
  }

  // 在W3突破区域
  if (w.length >= 3 && lastIdx >= w[2].startIdx && lastIdx <= w[2].endIdx) {
    if (waveResult.type === 'IMPULSE_UP' && price > w[0].endPrice) {
      signals.push({
        name: 'WAVE3_BREAKOUT_BUY', direction: 'BUY',
        strength: 0.6,
        stopPrice: w[1].endPrice * 0.99,
        detail: `波浪3浪推动(突破W1高${w[0].endPrice.toFixed(2)})`,
      })
    }
  }

  return signals
}

/**
 * 统一接口
 */
export function collectSignals(klineData) {
  if (!klineData || klineData.length < 30) {
    return { signals: [], meta: null }
  }

  const threshold = adaptiveThreshold(klineData)
  const pivots = zigzag(klineData, threshold)
  const waveResult = countWaves(pivots)
  const signals = identifyCurrentWave(klineData, waveResult)
  const fib = fibonacciTargets(waveResult)

  return {
    signals,
    meta: {
      pivots: pivots.length,
      waveType: waveResult?.type || null,
      currentWave: waveResult ? waveResult.waves.length : 0,
      fibonacci: fib,
    },
  }
}
