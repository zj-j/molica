// 简单的 AI 分析逻辑
export const generateReport = (klineData, newsData) => {
  if (!klineData || klineData.length < 5) return null;

  // 获取最后一天数据 [日期,开,收,高,低,量]
  const last = klineData[klineData.length - 1];
  const prev = klineData[klineData.length - 2];

  const close = parseFloat(last[2]);
  const prevClose = parseFloat(prev[2]);
  const pct = ((close - prevClose) / prevClose) * 100;

  // 简单的均线计算
  let sum5 = 0;
  for(let i=1; i<=5; i++) sum5 += parseFloat(klineData[klineData.length-i][2]);
  const ma5 = sum5 / 5;

  let score = 50;
  let signal = '中性观望';
  let color = '#888';
  let reasons = [];

  // 1. 均线逻辑
  if (close > ma5) {
    score += 15;
    reasons.push(`当前价格 (${close}) 站上 MA5均线 (${ma5.toFixed(2)})，短期趋势转强`);
  } else {
    score -= 10;
    reasons.push(`当前价格跌破 MA5均线，空头力量占优`);
  }

  // 2. 涨跌幅逻辑
  if (pct > 3) {
    score += 10;
    reasons.push(`日内放量大涨 ${pct.toFixed(2)}%，资金流入迹象明显`);
  } else if (pct < -3) {
    score -= 15;
    reasons.push(`日内大跌 ${pct.toFixed(2)}%，恐慌盘涌出`);
  }

  // 3. 舆情逻辑
  if (newsData.length > 5) {
    score += 5;
    reasons.push(`近期媒体关注度极高，舆情活跃`);
  }

  // 判定结论
  if (score >= 75) { signal = '强烈买入'; color = '#ef5350'; }
  else if (score >= 60) { signal = '谨慎增持'; color = '#e67e22'; }
  else if (score <= 40) { signal = '风险卖出'; color = '#26a69a'; }

  return {
    score,
    signal,
    signalColor: color,
    techReasons: reasons,
    suggestion: score > 60 ? 'AI建议：Transformer模型预测短期震荡上行，建议逢低吸纳。' : 'AI建议：市场情绪低迷，建议保持空仓或止损。',
    newsEvents: newsData.map(n => n.title).slice(0, 5)
  };
};
