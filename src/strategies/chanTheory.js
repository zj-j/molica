/**
 * 缠论策略 - 分型/笔/中枢/背驰/买卖点
 */

import { calculateMACD } from '@/utils/indicators'

/**
 * K线包含处理（缠论第一步）
 * 当相邻K线存在包含关系时，按趋势方向合并为一根
 * 上涨时取高高：high=max, low=max
 * 下跌时取低低：high=min, low=min
 * @param {Array} klineData
 * @returns {Array} 处理后的"合并K线"数组（含原始index引用）
 */
export function mergeContainedBars(klineData) {
  if (!klineData || klineData.length < 2) return klineData.map((bar, i) => ({
    index: i, time: bar[0],
    high: parseFloat(bar[3]), low: parseFloat(bar[4]),
  }))

  const merged = []
  for (let i = 0; i < klineData.length; i++) {
    const cur = {
      index: i, time: klineData[i][0],
      high: parseFloat(klineData[i][3]), low: parseFloat(klineData[i][4]),
    }
    if (merged.length < 2) {
      merged.push(cur)
      continue
    }
    const prev = merged[merged.length - 1]
    const pprev = merged[merged.length - 2]
    // 判断趋势方向（由前两根合并K线决定）
    const trendUp = prev.high > pprev.high

    // 检查包含关系：cur 与 prev 互包
    const curContainsPrev = cur.high >= prev.high && cur.low <= prev.low
    const prevContainsCur = prev.high >= cur.high && prev.low <= cur.low

    if (curContainsPrev || prevContainsCur) {
      // 合并：上涨取高高，下跌取低低
      if (trendUp) {
        merged[merged.length - 1] = {
          index: cur.index, time: cur.time,
          high: Math.max(prev.high, cur.high),
          low:  Math.max(prev.low,  cur.low),
        }
      } else {
        merged[merged.length - 1] = {
          index: cur.index, time: cur.time,
          high: Math.min(prev.high, cur.high),
          low:  Math.min(prev.low,  cur.low),
        }
      }
    } else {
      merged.push(cur)
    }
  }
  return merged
}

/**
 * 分型识别（基于包含处理后的合并K线）
 * 顶分型：中间K线高点 > 左右两根高点
 * 底分型：中间K线低点 < 左右两根低点
 * @param {Array} klineData
 * @returns {Array} [{ type: 'TOP'|'BOTTOM', index, price, time }]
 */
export function findFractals(klineData) {
  const fractals = []
  if (!klineData || klineData.length < 3) return fractals

  // 先做 K 线包含处理
  const bars = mergeContainedBars(klineData)

  for (let i = 1; i < bars.length - 1; i++) {
    const prevHigh = bars[i - 1].high
    const currHigh = bars[i].high
    const nextHigh = bars[i + 1].high
    const prevLow  = bars[i - 1].low
    const currLow  = bars[i].low
    const nextLow  = bars[i + 1].low

    if (currHigh > prevHigh && currHigh > nextHigh) {
      fractals.push({ type: 'TOP', index: bars[i].index, price: currHigh, time: bars[i].time })
    }
    if (currLow < prevLow && currLow < nextLow) {
      fractals.push({ type: 'BOTTOM', index: bars[i].index, price: currLow, time: bars[i].time })
    }
  }

  return fractals
}

/**
 * 笔识别
 * 顶分型→底分型 = 下笔，底分型→顶分型 = 上笔
 * 至少间隔4根K线
 * @param {Array} fractals - findFractals() 的返回值
 * @returns {Array} [{ direction: 'UP'|'DOWN', start, end, startPrice, endPrice }]
 */
export function findStrokes(fractals) {
  const strokes = []
  if (fractals.length < 2) return strokes

  // 过滤：交替出现的顶底分型，间隔>=4
  const filtered = [fractals[0]]
  for (let i = 1; i < fractals.length; i++) {
    const last = filtered[filtered.length - 1]
    if (fractals[i].type === last.type) {
      // 同类型：取极值
      if (fractals[i].type === 'TOP' && fractals[i].price > last.price) {
        filtered[filtered.length - 1] = fractals[i]
      } else if (fractals[i].type === 'BOTTOM' && fractals[i].price < last.price) {
        filtered[filtered.length - 1] = fractals[i]
      }
    } else if (fractals[i].index - last.index >= 4) {
      filtered.push(fractals[i])
    }
  }

  // 构建笔
  for (let i = 1; i < filtered.length; i++) {
    const prev = filtered[i - 1]
    const curr = filtered[i]
    strokes.push({
      direction: prev.type === 'BOTTOM' ? 'UP' : 'DOWN',
      start: prev.index,
      end: curr.index,
      startPrice: prev.price,
      endPrice: curr.price,
    })
  }

  return strokes
}

/**
 * 中枢识别
 * 连续3笔重叠区间 = 中枢
 * @param {Array} strokes
 * @returns {Array} [{ high, low, startIndex, endIndex }]
 */
export function findHubs(strokes) {
  const hubs = []
  if (strokes.length < 3) return hubs

  for (let i = 0; i <= strokes.length - 3; i++) {
    const s1 = strokes[i]
    const s2 = strokes[i + 1]
    const s3 = strokes[i + 2]

    // 每笔的高低点
    const ranges = [s1, s2, s3].map(s => ({
      high: Math.max(s.startPrice, s.endPrice),
      low: Math.min(s.startPrice, s.endPrice),
    }))

    // 重叠区间
    const overlapLow = Math.max(ranges[0].low, ranges[1].low, ranges[2].low)
    const overlapHigh = Math.min(ranges[0].high, ranges[1].high, ranges[2].high)

    if (overlapHigh > overlapLow) {
      hubs.push({
        high: overlapHigh,
        low: overlapLow,
        startIndex: s1.start,
        endIndex: s3.end,
      })
    }
  }

  // 合并相邻重叠的中枢
  const merged = []
  for (const hub of hubs) {
    const last = merged[merged.length - 1]
    if (last && hub.startIndex <= last.endIndex) {
      last.high = Math.max(last.high, hub.high)
      last.low = Math.min(last.low, hub.low)
      last.endIndex = Math.max(last.endIndex, hub.endIndex)
    } else {
      merged.push({ ...hub })
    }
  }

  return merged
}

/**
 * 背驰检测
 * 顶背驰：价格新高但MACD红柱面积缩小
 * 底背驰：价格新低但MACD绿柱面积缩小
 */
export function detectDivergence(klineData, strokes, macdData) {
  const result = { topDivergence: false, bottomDivergence: false }
  if (!strokes.length || strokes.length < 4 || !macdData) return result

  const macdHist = macdData.macd

  // 找最近两段同向笔比较
  const len = strokes.length
  for (let i = len - 1; i >= 2; i--) {
    const curr = strokes[i]
    const prev = strokes[i - 2] // 同向笔

    if (curr.direction === 'UP' && prev.direction === 'UP') {
      // 顶背驰：价格新高但MACD面积缩小
      if (curr.endPrice > prev.endPrice) {
        const prevArea = calcMacdArea(macdHist, prev.start, prev.end, true)
        const currArea = calcMacdArea(macdHist, curr.start, curr.end, true)
        if (currArea < prevArea * 0.8 && prevArea > 0) {
          result.topDivergence = true
        }
      }
      break
    }

    if (curr.direction === 'DOWN' && prev.direction === 'DOWN') {
      // 底背驰：价格新低但MACD面积缩小
      if (curr.endPrice < prev.endPrice) {
        const prevArea = calcMacdArea(macdHist, prev.start, prev.end, false)
        const currArea = calcMacdArea(macdHist, curr.start, curr.end, false)
        if (currArea < prevArea * 0.8 && prevArea > 0) {
          result.bottomDivergence = true
        }
      }
      break
    }
  }

  return result
}

function calcMacdArea(macdHist, start, end, positive) {
  let area = 0
  for (let i = start; i <= Math.min(end, macdHist.length - 1); i++) {
    const v = macdHist[i]
    if (v == null) continue
    if (positive && v > 0) area += v
    if (!positive && v < 0) area += Math.abs(v)
  }
  return area
}

/**
 * 买卖点识别
 * 一买：下跌趋势末端底背驰
 * 二买：离开下跌中枢后首次回调不破中枢高点
 * 三买：中枢震荡后向上突破
 * 顶背驰卖出
 */
export function identifyBuySellPoints(klineData, strokes, hubs, divergence) {
  const signals = []
  if (!strokes.length) return signals

  const lastStroke = strokes[strokes.length - 1]
  const price = lastStroke.endPrice

  // 一买：底背驰
  if (divergence.bottomDivergence && lastStroke.direction === 'DOWN') {
    const firstBuyHub = hubs.length > 0 ? hubs[hubs.length - 1] : null
    signals.push({
      name: 'CHAN_FIRST_BUY', direction: 'BUY',
      strength: 0.7,
      stopPrice: firstBuyHub ? firstBuyHub.low * 0.99 : null,
      detail: `缠论一买(底背驰,价格${price.toFixed(2)})`,
    })
  }

  // 顶背驰卖出
  if (divergence.topDivergence && lastStroke.direction === 'UP') {
    signals.push({
      name: 'CHAN_TOP_DIVERGENCE', direction: 'SELL',
      strength: 0.75,
      detail: `缠论顶背驰(价格${price.toFixed(2)})`,
    })
  }

  // 底背驰买入（非一买场景）
  if (divergence.bottomDivergence && lastStroke.direction === 'UP' && strokes.length >= 3) {
    signals.push({
      name: 'CHAN_BOTTOM_DIVERGENCE', direction: 'BUY',
      strength: 0.65,
      detail: `缠论底背驰反转(价格${price.toFixed(2)})`,
    })
  }

  // 二买/三买：需要中枢
  if (hubs.length > 0) {
    const lastHub = hubs[hubs.length - 1]

    // 二买：回调不破中枢高点
    if (lastStroke.direction === 'DOWN' && lastStroke.endPrice > lastHub.high) {
      signals.push({
        name: 'CHAN_SECOND_BUY', direction: 'BUY',
        strength: 0.6,
        stopPrice: lastHub.low * 0.99,
        detail: `缠论二买(回调不破中枢${lastHub.high.toFixed(2)})`,
      })
    }

    // 三买：向上突破中枢
    if (lastStroke.direction === 'UP' && lastStroke.startPrice < lastHub.high && lastStroke.endPrice > lastHub.high) {
      signals.push({
        name: 'CHAN_THIRD_BUY', direction: 'BUY',
        strength: 0.55,
        stopPrice: lastHub.low * 0.99,
        detail: `缠论三买(突破中枢${lastHub.high.toFixed(2)})`,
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

  const fractals = findFractals(klineData)
  const strokes = findStrokes(fractals)
  const hubs = findHubs(strokes)
  const macdData = calculateMACD(klineData)
  const divergence = detectDivergence(klineData, strokes, macdData)
  const signals = identifyBuySellPoints(klineData, strokes, hubs, divergence)

  return {
    signals,
    meta: {
      fractals: fractals.length,
      strokes: strokes.length,
      hubs: hubs.length,
      lastHub: hubs.length > 0 ? hubs[hubs.length - 1] : null,
      divergence,
    },
  }
}
