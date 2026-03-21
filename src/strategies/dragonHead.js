/**
 * 龙头策略 - 强势特征检测（简化版，无板块数据）
 */

import { calculateMA } from '@/utils/indicators'
import { parseBar } from '@/utils/parseBar'

/**
 * 龙头股特征检测
 * @param {Array} klineData
 * @returns {Object} { signals, meta }
 */
export function detectDragonHead(klineData) {
  const signals = []
  if (!klineData || klineData.length < 30) {
    return { signals, meta: null }
  }

  const len = klineData.length
  const bars = klineData.map(parseBar)
  const lastBar = bars[len - 1]

  // 均量
  const vols = bars.map(b => b.vol)
  let avgVol20 = 0
  for (let j = len - 20; j < len; j++) avgVol20 += vols[j]
  avgVol20 /= 20

  // MA20
  const ma20Arr = calculateMA(klineData, 20)
  const ma20 = ma20Arr[len - 1]

  // MA5
  const ma5Arr = calculateMA(klineData, 5)
  const ma5 = ma5Arr[len - 1]
  const biasMA5 = ma5 > 0 ? ((lastBar.close - ma5) / ma5) * 100 : 0

  let score = 0
  const traits = []

  // 近5日阳线占比高（活跃上涨）
  let bullCount5 = 0
  for (let j = Math.max(0, len - 5); j < len; j++) {
    if (bars[j].close > bars[j].open) bullCount5++
  }
  if (bullCount5 >= 3) {
    score++
    traits.push(`${bullCount5}阳`)
  }

  // 量比 > 1.5
  const volRatio = avgVol20 > 0 ? lastBar.vol / avgVol20 : 0
  if (volRatio > 1.5) {
    score++
    traits.push(`量比${volRatio.toFixed(1)}`)
  }

  // 涨幅领先（close vs MA20 偏离度高但<10%）
  const biasMA20 = ma20 > 0 ? ((lastBar.close - ma20) / ma20) * 100 : 0
  if (biasMA20 > 3 && biasMA20 < 10) {
    score++
    traits.push(`偏离MA20 ${biasMA20.toFixed(1)}%`)
  }

  // 连续阳线或涨停板检测（涨幅>9%）
  let consecutiveBull = 0
  for (let j = len - 3; j < len; j++) {
    if (bars[j].close > bars[j].open) consecutiveBull++
  }
  const prevClose = len >= 2 ? bars[len - 2].close : lastBar.open
  const dailyChange = prevClose > 0 ? (lastBar.close - prevClose) / prevClose * 100 : 0

  if (consecutiveBull >= 3 || dailyChange > 9) {
    score++
    if (dailyChange > 9) traits.push('涨停')
    else traits.push('连阳')
  }

  // biasMA5 放宽至 7%（龙头股可适当追高）
  const biasOk = biasMA5 < 7

  if (score >= 3 && biasOk) {
    signals.push({
      name: 'DRAGON_HEAD_BUY', direction: 'BUY',
      strength: 0.45 + score * 0.08,
      detail: `龙头特征(${traits.join(',')},bias=${biasMA5.toFixed(1)}%)`,
    })
  }

  return {
    signals,
    meta: {
      score,
      traits,
      volRatio: +volRatio.toFixed(2),
      biasMA5: +biasMA5.toFixed(2),
      biasMA20: +biasMA20.toFixed(2),
      dailyChange: +dailyChange.toFixed(2),
    },
  }
}

/**
 * 统一接口
 */
export function collectSignals(klineData) {
  return detectDragonHead(klineData)
}
