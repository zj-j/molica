/**
 * 贝叶斯公式修正验证测试
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { StrategyEngine } from '@/services/strategyEngine'

describe('bayesianCombine — 修正后的 strength 插值公式', () => {
    let engine

    beforeEach(() => {
        engine = new StrategyEngine()
    })

    it('无信号时返回 HOLD', () => {
        const result = engine.bayesianCombine([], 'NEUTRAL')
        expect(result.action).toBe('HOLD')
        expect(result.scores.buy).toBe(0)
    })

    it('strength=0 时后验等于先验（不更新）', () => {
        // 一个 strength=0 的信号不应改变后验
        const signals = [{ name: 'MACD_GOLD_STRONG', direction: 'BUY', strength: 0, detail: '' }]
        const result = engine.bayesianCombine(signals, 'NEUTRAL')
        // prior NEUTRAL = 0.5，strength=0 时 fullPosterior 计算后插值为 0 差值 = 仍为 0.5
        expect(result.scores.buy).toBeCloseTo(0.5, 2)
    })

    it('strength=1 时执行完整贝叶斯更新（后验高于先验）', () => {
        const signals = [
            { name: 'MACD_GOLD_STRONG', direction: 'BUY', strength: 1, detail: '' },
            { name: 'BOLL_OVERSOLD',    direction: 'BUY', strength: 1, detail: '' },
        ]
        const result = engine.bayesianCombine(signals, 'NEUTRAL')
        expect(result.scores.buy).toBeGreaterThan(0.5)
    })

    it('两个强买入信号后验超过阈值触发 BUY', () => {
        const signals = [
            { name: 'MACD_GOLD_STRONG', direction: 'BUY', strength: 1.0, detail: '' },
            { name: 'KDJ_OVERSOLD_GOLD', direction: 'BUY', strength: 1.0, detail: '' },
        ]
        const result = engine.bayesianCombine(signals, 'TRENDING')
        expect(result.action).toBe('BUY')
        expect(result.confidence).toBeGreaterThan(0.6)
    })

    it('单个高强度信号（strength>=0.7）且后验>0.7 时可触发', () => {
        // CHAN_FIRST_BUY 基础准确率 0.6，TRENDING 加权后 adjustedAcc 更高
        const signals = [
            { name: 'CHAN_FIRST_BUY', direction: 'BUY', strength: 0.7, detail: '' },
        ]
        const result = engine.bayesianCombine(signals, 'TRENDING')
        // 不保证触发，但后验应高于先验 0.55
        expect(result.scores.buy).toBeGreaterThan(0.55)
    })

    it('买卖信号同时存在时，只有多数方占优才触发', () => {
        const signals = [
            { name: 'MACD_GOLD_STRONG', direction: 'BUY',  strength: 1.0, detail: '' },
            { name: 'BOLL_OVERBOUGHT',  direction: 'SELL', strength: 1.0, detail: '' },
        ]
        const result = engine.bayesianCombine(signals, 'NEUTRAL')
        // 各一个信号，不触发（需要 >=2 或单个强）
        expect(result.action).toBe('HOLD')
    })

    it('后验概率始终在 [0,1] 区间内', () => {
        const signals = Array(10).fill(null).map(() => ({
            name: 'MACD_GOLD_STRONG', direction: 'BUY', strength: 1.0, detail: ''
        }))
        const result = engine.bayesianCombine(signals, 'TRENDING')
        expect(result.scores.buy).toBeGreaterThanOrEqual(0)
        expect(result.scores.buy).toBeLessThanOrEqual(1)
    })

    it('RANGING 市场先验偏空（0.45 buy），买信号更难触发', () => {
        const signals = [
            { name: 'MACD_GOLD_STRONG', direction: 'BUY', strength: 0.5, detail: '' },
            { name: 'KDJ_GOLD',         direction: 'BUY', strength: 0.5, detail: '' },
        ]
        const resultRanging  = engine.bayesianCombine(signals, 'RANGING')
        const resultTrending = engine.bayesianCombine(signals, 'TRENDING')
        expect(resultRanging.scores.buy).toBeLessThan(resultTrending.scores.buy)
    })
})
