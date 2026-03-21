import { describe, it, expect } from 'vitest'
import { formatNum, fmt, asNumber, getDeltaClass, getPercent, normalizeMinData, normalizeKlineData } from '@/utils/format'

describe('formatNum', () => {
    it('formats numbers to 2 decimal places', () => {
        expect(formatNum(10.456)).toBe('10.46')
        expect(formatNum(0)).toBe('0.00')
    })

    it('returns -- for non-numbers', () => {
        expect(formatNum('abc')).toBe('--')
        expect(formatNum(null)).toBe('--')
        expect(formatNum(undefined)).toBe('--')
    })
})

describe('fmt', () => {
    it('returns 0 decimals for numbers >= 1000', () => {
        expect(fmt(1234.56)).toBe('1235')
        expect(fmt(10000)).toBe('10000')
    })

    it('returns 1 decimal for numbers >= 100', () => {
        expect(fmt(123.456)).toBe('123.5')
        expect(fmt(999.99)).toBe('1000.0')
    })

    it('returns 2 decimals for numbers < 100', () => {
        expect(fmt(12.345)).toBe('12.35')
        expect(fmt(0.5)).toBe('0.50')
    })

    it('returns -- for invalid values', () => {
        expect(fmt(null)).toBe('--')
        expect(fmt(undefined)).toBe('--')
        expect(fmt(NaN)).toBe('--')
        expect(fmt(Infinity)).toBe('--')
    })

    it('handles negative numbers correctly', () => {
        expect(fmt(-1234)).toBe('-1234')
        expect(fmt(-50.123)).toBe('-50.12')
    })
})

describe('asNumber', () => {
    it('converts valid numbers', () => {
        expect(asNumber(42)).toBe(42)
        expect(asNumber('3.14')).toBe(3.14)
        expect(asNumber(0)).toBe(0)
    })

    it('returns null for invalid values', () => {
        expect(asNumber('abc')).toBeNull()
        expect(asNumber(NaN)).toBeNull()
        expect(asNumber(Infinity)).toBeNull()
    })
})

describe('getDeltaClass', () => {
    it('returns text-up when current >= previous', () => {
        expect(getDeltaClass(10, 9)).toBe('text-up')
        expect(getDeltaClass(10, 10)).toBe('text-up')
    })

    it('returns text-down when current < previous', () => {
        expect(getDeltaClass(9, 10)).toBe('text-down')
    })

    it('returns empty string for missing values', () => {
        expect(getDeltaClass(0, 10)).toBe('')
        expect(getDeltaClass(10, 0)).toBe('')
        expect(getDeltaClass(null, 10)).toBe('')
    })
})

describe('getPercent', () => {
    it('calculates positive percentage', () => {
        expect(getPercent(110, 100)).toBe('+10.00%')
    })

    it('calculates negative percentage', () => {
        expect(getPercent(90, 100)).toBe('-10.00%')
    })

    it('returns 0.00% for missing values', () => {
        expect(getPercent(0, 100)).toBe('0.00%')
        expect(getPercent(100, 0)).toBe('0.00%')
    })
})

describe('normalizeMinData', () => {
    it('normalizes minute data to standard format', () => {
        const input = [
            { time: '09:30', price: 10.5, vol: 1000, avg: 10.3 }
        ]
        const result = normalizeMinData(input)
        expect(result).toEqual([
            ['09:30', 10.5, 10.5, 10.5, 10.5, 1000, 10.3]
        ])
    })

    it('handles empty array', () => {
        expect(normalizeMinData([])).toEqual([])
    })
})

describe('normalizeKlineData', () => {
    it('swaps high/low indices correctly', () => {
        // Input: [date, open, close, high, low, vol]
        const input = [
            ['2024-01-01', 10.0, 11.0, 12.0, 9.0, 5000]
        ]
        const result = normalizeKlineData(input)
        // Output: [date, open, close, low, high, vol]
        expect(result).toEqual([
            ['2024-01-01', 10.0, 11.0, 9.0, 12.0, 5000]
        ])
    })

    it('handles empty array', () => {
        expect(normalizeKlineData([])).toEqual([])
    })
})
