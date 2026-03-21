import { describe, it, expect } from 'vitest'
import { calculateMA, calculateRSI } from '@/utils/indicators'
import { makeKlineFromCloses } from '../helpers/makeKline'

// Alias for readability
const makeKline = makeKlineFromCloses

describe('calculateMA', () => {
    it('returns null padding for initial periods', () => {
        const data = makeKline([10, 11, 12, 13, 14])
        const ma5 = calculateMA(data, 5)
        expect(ma5[0]).toBeNull()
        expect(ma5[1]).toBeNull()
        expect(ma5[2]).toBeNull()
        expect(ma5[3]).toBeNull()
    })

    it('calculates correct MA values', () => {
        const data = makeKline([10, 12, 14, 16, 18])
        const ma5 = calculateMA(data, 5)
        // MA5 at index 4 = (10+12+14+16+18)/5 = 14
        expect(ma5[4]).toBe(14)
    })

    it('output length matches input length', () => {
        const data = makeKline([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
        const ma3 = calculateMA(data, 3)
        expect(ma3.length).toBe(10)
    })

    it('handles MA1 (identity)', () => {
        const data = makeKline([5, 10, 15])
        const ma1 = calculateMA(data, 1)
        expect(ma1[0]).toBe(5)
        expect(ma1[1]).toBe(10)
        expect(ma1[2]).toBe(15)
    })
})

describe('calculateRSI', () => {
    it('returns all null for data shorter than period', () => {
        const data = makeKline([10, 11, 12])
        const rsi = calculateRSI(data, 14)
        expect(rsi.every(v => v === null)).toBe(true)
    })

    it('returns RSI between 0 and 100', () => {
        const closes = Array.from({ length: 30 }, (_, i) => 10 + Math.sin(i) * 2)
        const data = makeKline(closes)
        const rsi = calculateRSI(data, 14)

        const validValues = rsi.filter(v => v !== null)
        expect(validValues.length).toBeGreaterThan(0)
        validValues.forEach(v => {
            expect(v).toBeGreaterThanOrEqual(0)
            expect(v).toBeLessThanOrEqual(100)
        })
    })

    it('returns 100 for steadily rising data', () => {
        const closes = Array.from({ length: 20 }, (_, i) => 10 + i)
        const data = makeKline(closes)
        const rsi = calculateRSI(data, 14)

        const lastRSI = rsi[rsi.length - 1]
        expect(lastRSI).toBe(100)
    })

    it('output length matches input length', () => {
        const data = makeKline(Array.from({ length: 30 }, (_, i) => 10 + i * 0.5))
        const rsi = calculateRSI(data, 14)
        expect(rsi.length).toBe(30)
    })
})
