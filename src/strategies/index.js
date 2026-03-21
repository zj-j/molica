/**
 * 策略注册表 - 统一管理所有量化策略的启用/禁用
 *
 * 设计原则：
 * - 权重调整由 strategyEngine.js 的 REGIME_WEIGHT 在每次 analyze() 时动态计算
 * - 本层只控制策略的启用/禁用（用户显式操作）
 * - autoOptimize 只做分析和建议展示，不修改注册表
 */

import * as trendClassifier from './trendClassifier'
import * as volumePatterns from './volumePatterns'
import * as candlestickPatterns from './candlestickPatterns'
import * as boxOscillation from './boxOscillation'
import * as chanTheory from './chanTheory'
import * as elliottWave from './elliottWave'
import * as sentimentCycle from './sentimentCycle'
import * as dragonHead from './dragonHead'
import { calculateATR, calculateADX } from '@/utils/indicators'

const STORAGE_KEY = 'MOLICA_STRATEGY_CONFIG'

export const STRATEGY_REGISTRY = {
  trendClassifier: { enabled: true, name: '趋势分级', module: trendClassifier },
  volumePatterns:  { enabled: true, name: '量价形态', module: volumePatterns },
  candlestick:     { enabled: true, name: 'K线形态', module: candlestickPatterns },
  boxOscillation:  { enabled: true, name: '箱体震荡', module: boxOscillation },
  chanTheory:      { enabled: true, name: '缠论', module: chanTheory },
  elliottWave:     { enabled: true, name: '波浪理论', module: elliottWave },
  sentimentCycle:  { enabled: true, name: '情绪周期', module: sentimentCycle },
  dragonHead:      { enabled: true, name: '龙头策略', module: dragonHead },
}

/**
 * 从 localStorage 加载用户策略启用/禁用配置
 * 只同步 enabled 字段，不干预权重（权重由引擎 REGIME_WEIGHT 实时处理）
 */
export function applyUserConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const userConfig = JSON.parse(raw)
    if (!userConfig || typeof userConfig !== 'object') return

    for (const [key, config] of Object.entries(STRATEGY_REGISTRY)) {
      const uc = userConfig[key]
      if (uc && typeof uc === 'object') {
        if (typeof uc.enabled === 'boolean') config.enabled = uc.enabled
      }
    }
  } catch { /* ignore */ }
}

// 启动时加载一次
applyUserConfig()

/**
 * 运行所有启用的策略，收集信号和元数据
 * 不做权重调整——权重由 strategyEngine 的 bayesianCombine + REGIME_WEIGHT 处理
 */
export function runAllStrategies(klineData, context = {}) {
  const allSignals = []
  const strategyMeta = {}
  const activeStrategies = []

  let trendResult = context.trendResult || null
  if (STRATEGY_REGISTRY.trendClassifier.enabled) {
    const result = trendClassifier.collectSignals(klineData)
    trendResult = result.meta
    allSignals.push(...result.signals)
    strategyMeta.trendClassifier = result.meta
    if (result.signals.length > 0) activeStrategies.push('趋势分级')
  }

  const enrichedContext = { ...context, trendResult }

  for (const [key, config] of Object.entries(STRATEGY_REGISTRY)) {
    if (key === 'trendClassifier' || !config.enabled) continue

    try {
      const result = config.module.collectSignals(klineData, enrichedContext)
      if (result.signals && result.signals.length > 0) {
        allSignals.push(...result.signals)
        activeStrategies.push(config.name)
      }
      if (result.meta) {
        strategyMeta[key] = result.meta
      }
    } catch (e) {
      console.warn(`Strategy ${key} error:`, e)
    }
  }

  return { signals: allSignals, strategyMeta, activeStrategies }
}

/**
 * 市场环境分析（只读）— 用于策略管理页面展示建议，不修改任何配置
 *
 * 分析维度：
 * - ADX → 趋势强度
 * - ATR/Price → 波动率
 * - 量比 → 资金活跃度
 * - 近期K线形态
 *
 * 返回当前环境下各策略的适配度评估（仅供参考）
 */
export function analyzeMarketRegime(klineData) {
  if (!klineData || klineData.length < 30) {
    return { regime: 'UNKNOWN', description: '数据不足，无法分析市场环境', suggestions: [] }
  }

  const adxData = calculateADX(klineData)
  const lastADX = adxData.adx[adxData.adx.length - 1] || 20

  const atr = calculateATR(klineData)
  const lastATR = atr[atr.length - 1] || 0
  const lastClose = parseFloat(klineData[klineData.length - 1][2])
  const atrRatio = lastClose > 0 ? (lastATR / lastClose) * 100 : 0

  const vols = klineData.map(d => parseFloat(d[5]))
  const recent5Vol = vols.slice(-5).reduce((a, b) => a + b, 0) / 5
  const prev20Vol = vols.slice(-25, -5).reduce((a, b) => a + b, 0) / Math.max(vols.slice(-25, -5).length, 1)
  const volRatio = prev20Vol > 0 ? recent5Vol / prev20Vol : 1

  const recent5 = klineData.slice(-5)
  const bearCount = recent5.filter(d => parseFloat(d[2]) < parseFloat(d[1])).length
  const bullCount = 5 - bearCount

  // 判定 regime
  let regime = 'NEUTRAL'
  if (atrRatio > 3.0) regime = 'VOLATILE'
  else if (lastADX > 25) regime = 'TRENDING'
  else if (lastADX < 20) regime = 'RANGING'

  // 生成各策略的适配度建议（引擎内部已通过 REGIME_WEIGHT 自动处理）
  const SUITABILITY = {
    TRENDING: {
      trendClassifier: '★★★ 核心策略',
      volumePatterns: '★★★ 突破确认',
      candlestick: '★★ 辅助确认',
      boxOscillation: '★ 不适用',
      chanTheory: '★★★ 买卖点清晰',
      elliottWave: '★★★ 浪型明确',
      sentimentCycle: '★★ 追踪动能',
      dragonHead: '★★★ 龙头机会多',
    },
    RANGING: {
      trendClassifier: '★ 信号频繁反转',
      volumePatterns: '★★ 等待突破',
      candlestick: '★★★ 反转形态多',
      boxOscillation: '★★★ 核心策略',
      chanTheory: '★★ 中枢震荡',
      elliottWave: '★ 浪型不清',
      sentimentCycle: '★★★ 情绪钟摆',
      dragonHead: '★ 缺乏持续性',
    },
    VOLATILE: {
      trendClassifier: '★★ 趋势快速切换',
      volumePatterns: '★★ 放量信号多',
      candlestick: '★★ 大阴大阳',
      boxOscillation: '★ 箱体频繁破坏',
      chanTheory: '★ 分型杂乱',
      elliottWave: '★ 浪型失效',
      sentimentCycle: '★★★ 核心参考',
      dragonHead: '★★★ 强势龙头突出',
    },
    NEUTRAL: {
      trendClassifier: '★★ 中性',
      volumePatterns: '★★ 中性',
      candlestick: '★★ 中性',
      boxOscillation: '★★ 中性',
      chanTheory: '★★ 中性',
      elliottWave: '★★ 中性',
      sentimentCycle: '★★ 中性',
      dragonHead: '★★ 中性',
    },
  }

  const suggestions = Object.entries(SUITABILITY[regime] || SUITABILITY.NEUTRAL).map(([id, suitability]) => ({
    id,
    name: STRATEGY_REGISTRY[id]?.name || id,
    suitability,
    isCore: suitability.startsWith('★★★'),
    isWeak: suitability.startsWith('★ '),
  }))

  // 描述
  const parts = []
  const regimeLabel = { TRENDING: '趋势', RANGING: '震荡', VOLATILE: '高波动', NEUTRAL: '中性' }
  parts.push(`${regimeLabel[regime] || '未知'}环境`)
  parts.push(`ADX=${lastADX.toFixed(1)}`)
  parts.push(`波动率=${atrRatio.toFixed(1)}%`)
  parts.push(`量比=${volRatio.toFixed(1)}`)
  if (bearCount >= 4) parts.push(`连续${bearCount}阴`)
  if (bullCount >= 4) parts.push(`连续${bullCount}阳`)

  const note = regime === 'TRENDING'
    ? '引擎已自动提升趋势类信号权重，降低震荡类信号权重'
    : regime === 'RANGING'
    ? '引擎已自动提升箱体/反转类信号权重，降低趋势追踪类权重'
    : regime === 'VOLATILE'
    ? '引擎已自动提升情绪/龙头类信号权重，降低结构分析类权重'
    : '引擎使用均衡权重'

  return {
    regime,
    adx: lastADX,
    atrPercent: atrRatio,
    volRatio,
    bearCount,
    bullCount,
    description: parts.join(' · '),
    note,
    suggestions,
  }
}
