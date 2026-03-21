import { describe, it, expect } from 'vitest'
import { runAllStrategies, STRATEGY_REGISTRY } from '@/strategies/index'
import { makeKline } from '../helpers/makeKline'

describe('STRATEGY_REGISTRY', () => {
    it('has 8 registered strategies', () => {
        expect(Object.keys(STRATEGY_REGISTRY).length).toBe(8)
    })

    it('all strategies have required fields', () => {
        for (const [key, config] of Object.entries(STRATEGY_REGISTRY)) {
            expect(config.enabled).toBe(true)
            expect(typeof config.name).toBe('string')
            expect(typeof config.module.collectSignals).toBe('function')
        }
    })
})

describe('runAllStrategies', () => {
    it('returns signals array, strategyMeta, and activeStrategies', () => {
        const data = makeKline(60)
        const result = runAllStrategies(data)

        expect(Array.isArray(result.signals)).toBe(true)
        expect(typeof result.strategyMeta).toBe('object')
        expect(Array.isArray(result.activeStrategies)).toBe(true)
    })

    it('signals have required fields', () => {
        const data = makeKline(60)
        const result = runAllStrategies(data)

        for (const signal of result.signals) {
            expect(signal).toHaveProperty('name')
            expect(signal).toHaveProperty('direction')
            expect(['BUY', 'SELL']).toContain(signal.direction)
        }
    })

    it('strategyMeta always includes trendClassifier', () => {
        const data = makeKline(60)
        const result = runAllStrategies(data)

        expect(result.strategyMeta).toHaveProperty('trendClassifier')
        expect(result.strategyMeta.trendClassifier).toHaveProperty('trendStatus')
    })

    it('handles insufficient data gracefully', () => {
        const data = makeKline(5)  // very short
        const result = runAllStrategies(data)

        // Should not throw
        expect(result).toBeDefined()
        expect(Array.isArray(result.signals)).toBe(true)
    })

    it('does not throw on empty data', () => {
        expect(() => runAllStrategies([])).not.toThrow()
    })
})
