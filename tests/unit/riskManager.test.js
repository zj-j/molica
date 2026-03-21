import { describe, it, expect } from 'vitest'
import { checkStopLoss, calculateRiskMetrics, checkConcentration } from '@/services/riskManager'

describe('checkStopLoss', () => {
    const basePosition = { code: '000001', cost: 10.0, amount: 100 }

    it('returns HOLD for valid position within bounds', () => {
        const result = checkStopLoss(basePosition, 10.2)
        expect(result.action).toBe('HOLD')
    })

    it('returns HOLD for invalid data', () => {
        expect(checkStopLoss({ cost: 0 }, 10).action).toBe('HOLD')
        expect(checkStopLoss({ cost: 10 }, 0).action).toBe('HOLD')
        expect(checkStopLoss({ cost: null }, 10).action).toBe('HOLD')
    })

    it('triggers EXIT_STOP_LOSS when price drops below threshold', () => {
        // Default stopLossRate = 0.03 (3%)
        // cost = 10.0, stop at 9.70
        const result = checkStopLoss(basePosition, 9.60)
        expect(result.action).toBe('EXIT_STOP_LOSS')
        expect(result.exitRatio).toBe(1)
    })

    it('triggers EXIT_TAKE_PROFIT when price exceeds threshold', () => {
        // Default takeProfitRate = 0.05 (5%)
        // cost = 10.0, take profit at 10.50
        const result = checkStopLoss(basePosition, 10.60)
        expect(result.action).toBe('EXIT_TAKE_PROFIT')
    })

    it('triggers EXIT_TRAILING with highestPrice', () => {
        // Default trailingStopRate = 0.02 (2%)
        const position = { ...basePosition, highestPrice: 11.0 }
        // Trail from 11.0, stop at 11.0 * (1-0.02) = 10.78
        const result = checkStopLoss(position, 10.70)
        expect(result.action).toBe('EXIT_TRAILING')
    })

    it('triggers ATR stop loss when atr provided', () => {
        // ATR = 0.5, stop = 10.0 - 2.0*0.5 = 9.0
        const result = checkStopLoss(basePosition, 8.90, { atr: 0.5 })
        expect(result.action).toBe('EXIT_STOP_LOSS')
        expect(result.reason).toContain('ATR')
    })

    it('uses custom config overrides', () => {
        const result = checkStopLoss(basePosition, 9.80, { stopLossRate: 0.05 })
        // 5% stop from 10.0 = 9.50, so 9.80 is still HOLD
        expect(result.action).toBe('HOLD')
    })
})

describe('checkConcentration', () => {
    it('returns empty array when no holdings', () => {
        const warnings = checkConcentration([], 100000)
        expect(warnings).toEqual([])
    })

    it('returns warnings when totalCapital is 0 (division by zero)', () => {
        const warnings = checkConcentration([{ code: '000001', cost: 10, amount: 100 }], 0)
        expect(warnings.length).toBeGreaterThan(0)
    })
})

describe('calculateRiskMetrics', () => {
    it('handles empty trade history', () => {
        const metrics = calculateRiskMetrics([], [])
        expect(metrics).toBeDefined()
        expect(metrics.totalTrades).toBe(0)
    })

    it('calculates basic metrics from trades', () => {
        const trades = [
            { type: 'sell', pnl: 100, pnlRate: 0.1 },
            { type: 'sell', pnl: -50, pnlRate: -0.05 },
            { type: 'sell', pnl: 200, pnlRate: 0.2 },
        ]
        const equity = [
            { time: '2024-01-01', equity: 10000 },
            { time: '2024-01-02', equity: 10100 },
            { time: '2024-01-03', equity: 10050 },
            { time: '2024-01-04', equity: 10250 },
        ]
        const metrics = calculateRiskMetrics(trades, equity)
        expect(metrics.totalTrades).toBe(3)
        expect(metrics.winRate).toBeCloseTo(2/3)
    })
})
