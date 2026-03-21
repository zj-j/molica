/**
 * 解析K线数组为对象格式
 * 格式: [date, open, close, high, low, vol]
 *        [0]   [1]   [2]    [3]  [4]  [5]
 */
export function parseBar(bar) {
  return {
    open:  parseFloat(bar[1]),
    close: parseFloat(bar[2]),
    high:  parseFloat(bar[3]),
    low:   parseFloat(bar[4]),
    vol:   parseFloat(bar[5]),
  }
}
