/**
 * 缠论策略单元测试
 */
import { describe, it, expect } from 'vitest'
import { mergeContainedBars, findFractals, findStrokes, findHubs } from '@/strategies/chanTheory'

// 生成简单测试用 K 线 [date, open, close, high, low, vol]
function makeBar(i, high, low) {
    return [`2024-01-${String(i).padStart(2, '0')}`, low, (high + low) / 2, high, low, 1000]
}

describe('mergeContainedBars — K线包含处理', () => {
    it('无包含时返回相同数量的 bar', () => {
        const kline = [
            makeBar(1, 10, 8),
            makeBar(2, 11, 9),
            makeBar(3, 12, 10),
        ]
        const merged = mergeContainedBars(kline)
        expect(merged.length).toBe(3)
    })

    it('下一根包含上一根时合并为一根', () => {
        const kline = [
            makeBar(1, 10, 8),
            makeBar(2, 11, 9),
            makeBar(3, 12, 7), // 包含前一根 (11,9)
        ]
        const merged = mergeContainedBars(kline)
        // 上涨趋势：取高高，第3根合并第2根
        expect(merged.length).toBe(2)
    })

    it('合并后保留原始 time', () => {
        const kline = [
            makeBar(1, 10, 8),
            makeBar(2, 11, 9),
            makeBar(3, 12, 7),
        ]
        const merged = mergeContainedBars(kline)
        expect(merged[merged.length - 1].time).toBeDefined()
    })

    it('多次包含连续合并', () => {
        const kline = [
            makeBar(1, 10, 8),
            makeBar(2, 11, 9),
            makeBar(3, 12, 7),
            makeBar(4, 13, 6), // 再次包含
        ]
        const merged = mergeContainedBars(kline)
        expect(merged.length).toBeLessThan(4)
    })
})

describe('findFractals — 分型识别', () => {
    it('数据不足时返回空数组', () => {
        expect(findFractals([])).toEqual([])
        expect(findFractals([makeBar(1, 10, 8)])).toEqual([])
    })

    it('识别明显的顶分型', () => {
        // 底-高-底 结构
        const kline = [
            makeBar(1, 9, 7),
            makeBar(2, 12, 10), // 顶分型
            makeBar(3, 10, 8),
        ]
        const fractals = findFractals(kline)
        const tops = fractals.filter(f => f.type === 'TOP')
        expect(tops.length).toBeGreaterThanOrEqual(1)
    })

    it('识别明显的底分型', () => {
        const kline = [
            makeBar(1, 12, 10),
            makeBar(2, 9, 7),  // 底分型
            makeBar(3, 11, 9),
        ]
        const fractals = findFractals(kline)
        const bottoms = fractals.filter(f => f.type === 'BOTTOM')
        expect(bottoms.length).toBeGreaterThanOrEqual(1)
    })

    it('分型价格正确', () => {
        const kline = [
            makeBar(1, 9, 7),
            makeBar(2, 15, 12), // 顶分型，high=15
            makeBar(3, 10, 8),
        ]
        const fractals = findFractals(kline)
        const top = fractals.find(f => f.type === 'TOP')
        if (top) expect(top.price).toBe(15)
    })
})

describe('findStrokes — 笔识别', () => {
    it('分型不足时返回空数组', () => {
        expect(findStrokes([])).toEqual([])
        expect(findStrokes([{ type: 'TOP', index: 1, price: 10, time: '' }])).toEqual([])
    })

    it('顶底交替构成一笔', () => {
        const fractals = [
            { type: 'BOTTOM', index: 1,  price: 8,  time: '' },
            { type: 'TOP',    index: 6,  price: 12, time: '' }, // 间隔 5 >= 4
        ]
        const strokes = findStrokes(fractals)
        expect(strokes.length).toBe(1)
        expect(strokes[0].direction).toBe('UP')
    })

    it('间隔不足 4 根 K 线时不构成笔', () => {
        const fractals = [
            { type: 'BOTTOM', index: 1, price: 8,  time: '' },
            { type: 'TOP',    index: 3, price: 12, time: '' }, // 间隔 2 < 4
        ]
        const strokes = findStrokes(fractals)
        expect(strokes.length).toBe(0)
    })
})

describe('findHubs — 中枢识别', () => {
    it('笔不足 3 根时返回空数组', () => {
        expect(findHubs([])).toEqual([])
        expect(findHubs([{startPrice:8, endPrice:12}])).toEqual([])
    })

    it('3 根有重叠的笔构成中枢', () => {
        const strokes = [
            { direction: 'UP',   start: 0,  end: 5,  startPrice: 8,  endPrice: 12 },
            { direction: 'DOWN', start: 5,  end: 10, startPrice: 12, endPrice: 9  },
            { direction: 'UP',   start: 10, end: 15, startPrice: 9,  endPrice: 11 },
        ]
        const hubs = findHubs(strokes)
        expect(hubs.length).toBeGreaterThanOrEqual(1)
        expect(hubs[0].high).toBeDefined()
        expect(hubs[0].low).toBeDefined()
        expect(hubs[0].high).toBeGreaterThan(hubs[0].low)
    })
})
