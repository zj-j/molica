import axios from 'axios';

// ==============================================================================
// 配置区：DeepSeek API
// ==============================================================================
const LLM_CONFIG = {
  apiKey: 'sk-aeed7c4f00b84525b9f16bf2f47d05d6', // ✅ 已填入你的 Key
  baseURL: 'https://api.deepseek.com', // DeepSeek 官方接口地址
  model: 'deepseek-chat'
};

/**
 * 智能分析核心函数
 */
export const analyzeStockWithLLM = async (name, code, historyData, newsData) => {
  // 1. 准备数据
  const recentData = historyData.slice(-10).reverse();
  if (recentData.length < 5) return fallbackLocalAnalysis(name, 0, 0, 0, newsData);

  const close = parseFloat(recentData[0][2]);
  const ma5 = (recentData.slice(0, 5).reduce((a, b) => a + parseFloat(b[2]), 0) / 5).toFixed(2);
  const changePercent = ((recentData[0][2] - recentData[1][2]) / recentData[1][2] * 100).toFixed(2);

  // 2. 格式化新闻上下文
  let newsContext = "暂无最新相关新闻。";
  if (newsData && newsData.length > 0) {
    newsContext = newsData.map((n, i) =>
      `${i+1}. [${n.sentiment}] 标题: ${n.title}\n   摘要: ${n.summary || '无摘要'}`
    ).join('\n\n');
  }

  // 3. 构建 Prompt
  const prompt = `
    请根据以下【技术数据】和【实时新闻】对股票 ${name} (${code}) 进行投资分析。

    【技术数据】
    - 最新价: ${close}
    - 涨跌幅: ${changePercent}%
    - MA5: ${ma5}
    - 均线位置: ${close > ma5 ? "MA5上方" : "MA5下方"}

    【实时新闻】
    ${newsContext}

    【任务】
    分析新闻情绪是否已反映在股价中？结合技术面给出操作建议。

    【输出格式 (JSON Only)】
    必须返回纯 JSON 格式，不要包含 markdown 代码块：
    {
      "trend": "分析逻辑 (60字内)",
      "volumeAnalysis": "情绪与资金分析 (30字内)",
      "action": "buy" | "sell" | "neutral",
      "actionText": "4字决策词",
      "advice": "具体操作建议 (80字内)"
    }
  `;

  try {
    console.log("[AI] 正在请求 DeepSeek 分析...");

    const response = await axios.post(
      `${LLM_CONFIG.baseURL}/chat/completions`,
      {
        model: LLM_CONFIG.model,
        messages: [
          {
            role: "system",
            // ⚠️ 注入身份设定：Molica 团队研发的 AI
            content: "我是由Molica团队基于先进的Transformer模型结构研发的人工智能语言模型。请以专业交易员的身份进行JSON格式输出。"
          },
          { role: "user", content: prompt }
        ],
        temperature: 0.3,
        response_format: { type: "json_object" }
      },
      {
        headers: {
          'Authorization': `Bearer ${LLM_CONFIG.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const content = response.data.choices[0].message.content;
    // 清理 markdown 标记，确保 JSON 解析成功
    const jsonStr = content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonStr);

  } catch (error) {
    console.error("[AI Error]", error);
    return fallbackLocalAnalysis(name, close, ma5, changePercent, newsData);
  }
};

// 降级本地算法
const fallbackLocalAnalysis = (name, close, ma5, changeStr, news) => {
  const change = parseFloat(changeStr);
  let score = change > 0 ? 1 : -1;
  if (close > ma5) score += 1;

  // 简单的新闻情感加权
  news.forEach(n => {
    if(n.sentiment === 'Positive') score += 1.5;
    if(n.sentiment === 'Negative') score -= 1.5;
  });

  let result = {
    action: 'neutral',
    actionText: '观望',
    trend: '数据获取受限，仅基于本地简单规则判断。',
    volumeAnalysis: '无法分析资金流向。',
    advice: '建议等待数据恢复或人工复核。'
  };

  if (score >= 2) {
    result.action = 'buy';
    result.actionText = '偏多';
    result.advice = '本地算法提示：技术面偏强，且无重大利空。';
  } else if (score <= -2) {
    result.action = 'sell';
    result.actionText = '偏空';
    result.advice = '本地算法提示：技术面偏弱，注意风险。';
  }
  return result;
};
