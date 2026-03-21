/**
 * 信号流水线端到端集成测试
 * 验证从 K 线数据 → StrategyEngine.analyze() → 信号输出的完整链路
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { StrategyEngine } from '@/services/strategyEngine'
import { makeKline, makeKlineFromCloses } from '../helpers/makeKline'

describe('StrategyEngine — 端到端信号流水线', () => {
    let engine

    beforeEach(() => {
        engine = new StrategyEngine()
    })

    it('数据不足 30 根时返回 HOLD', () => {
        const kline = makeKline(20)
        const result = engine.analyze(kline)
        expect(result.action).toBe('HOLD')
        expect(result.message).toContain('数据不足')
    })

    it('正常数据返回合法的 action 枚举值', () => {
        const kline = makeKline(100)
        const result = engine.analyze(kline)
        expect(['BUY', 'SELL', 'HOLD']).toContain(result.action)
    })

    it('返回值包含必要的元数据字段', () => {
        const kline = makeKline(100)
        const result = engine.analyze(kline)
        expect(result).toHaveProperty('action')
        expect(result).toHaveProperty('confidence')
        expect(result).toHaveProperty('message')
    })

    it('confidence 始终在 [0, 0.95] 范围内', () => {
        for (let i = 0; i < 3; i++) {
            const kline = makeKline(100)
            const result = engine.analyze(kline)
            expect(result.confidence).toBeGreaterThanOrEqual(0)
            expect(result.confidence).toBeLessThanOrEqual(0.95)
        }
    })

    it('停牌股（最后一根成交量=0）返回 HOLD SUSPENDED', () => {
        const kline = makeKline(60)
        kline[kline.length - 1][5] = 0  // vol = 0
        const result = engine.analyze(kline)
        expect(result.action).toBe('HOLD')
        expect(result.type).toBe('SUSPENDED')
    })

    it('注入行为因子后不报错，返回值结构不变', () => {
        const kline = makeKline(100)
        engine.setBehavioralFactors({
            chip:      { resistance: 12, support: 9, concentrationZones: [], isConcentrated: false },
            moneyFlow: { netFlow: 1000, trend: 'BUYING', strength: 0.4 },
            sentiment: { momentum: 0.6, participation: 0.5, squeeze: false, overall: 0.55 },
        })
        const result = engine.analyze(kline)
        expect(result).toHaveProperty('action')
        expect(['BUY', 'SELL', 'HOLD']).toContain(result.action)
    })

    it('resolveConflicts 对冲突信号降低动量策略权重', () => {
        // 直接测试 resolveConflicts 方法
        const signals = [
            { name: 'CHAN_TOP_DIVERGENCE', direction: 'SELL', strength: 0.8, detail: '' },
            { name: 'DRAGON_HEAD_BUY',    direction: 'BUY',  strength: 0.7, detail: '' },
        ]
        const resolved = engine.resolveConflicts(signals)
        const dragonAfter = resolved.find(s => s.name === 'DRAGON_HEAD_BUY')
        expect(dragonAfter.strength).toBeLessThan(0.7)
    })

    it('指标缓存：连续调用两次相同数据时不报错', () => {
        const kline = makeKline(80)
        const r1 = engine.analyze(kline)
        // 模拟新增一根 bar
        const klineExtended = [...kline, makeKline(1)[0]]
        const r2 = engine.analyze(klineExtended)
        expect(r1.action).toBeDefined()
        expect(r2.action).toBeDefined()
    })

    it('切换股票（数据长度减小）时缓存自动清空', () => {
        const kline1 = makeKline(80)
        engine.analyze(kline1)
        const kline2 = makeKline(50) // 新股票，数据更少
        expect(() => engine.analyze(kline2)).not.toThrow()
    })

    it('单调上涨 100 根 bar 不抛出异常', () => {
        const closes = Array.from({length: 100}, (_, i) => 10 + i * 0.05)
        const kline = makeKlineFromCloses(closes)
        expect(() => engine.analyze(kline)).not.toThrow()
    })

    it('单调下跌 100 根 bar 不抛出异常', () => {
        const closes = Array.from({length: 100}, (_, i) => 20 - i * 0.05)
        const kline = makeKlineFromCloses(closes)
        expect(() => engine.analyze(kline)).not.toThrow()
    })
})
