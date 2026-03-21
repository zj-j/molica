import { describe, it, expect } from 'vitest'
import { StrategyEngine } from '@/services/strategyEngine'
import { makeKline } from '../helpers/makeKline'

describe('StrategyEngine', () => {
    it('instantiates without error', () => {
        const engine = new StrategyEngine()
        expect(engine).toBeDefined()
    })

    it('analyze returns a valid signal object', () => {
        const engine = new StrategyEngine()
        const data = makeKline(60)
        const result = engine.analyze(data)

        expect(result).toBeDefined()
        expect(result).toHaveProperty('action')
        expect(result).toHaveProperty('confidence')
        expect(result).toHaveProperty('signals')
        expect(Array.isArray(result.signals)).toBe(true)
    })

    it('action is one of BUY, SELL, HOLD', () => {
        const engine = new StrategyEngine()
        const data = makeKline(60)
        const result = engine.analyze(data)

        expect(['BUY', 'SELL', 'HOLD']).toContain(result.action)
    })

    it('confidence is between 0 and 1', () => {
        const engine = new StrategyEngine()
        const data = makeKline(60)
        const result = engine.analyze(data)

        expect(result.confidence).toBeGreaterThanOrEqual(0)
        expect(result.confidence).toBeLessThanOrEqual(1)
    })

    it('handles short data without crashing', () => {
        const engine = new StrategyEngine()
        const data = makeKline(3)
        expect(() => engine.analyze(data)).not.toThrow()
    })

    it('returns required keys in result', () => {
        const engine = new StrategyEngine()
        const data = makeKline(60)

        const result = engine.analyze(data)
        const requiredKeys = ['action', 'confidence', 'signals']
        for (const key of requiredKeys) {
            expect(result).toHaveProperty(key)
        }
    })
})
