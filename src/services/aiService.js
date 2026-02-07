import axios from "axios";
import {
    calculateMACD,
    calculateBOLL,
    calculateRSI,
} from "../utils/indicators";

// ==============================================================================
// 配置区：DeepSeek API
// ==============================================================================
const LLM_CONFIG = {
    apiKey: "sk-aeed7c4f00b84525b9f16bf2f47d05d6",
    baseURL: "https://api.deepseek.com/chat/completions",
    model: "deepseek-chat",
};

/**
 * 深度智能风险分析函数
 * @param {Object} stockInfo 股票基础信息 { name, code, price, changePercent }
 * @param {Object} fundamentalInfo 基本面数据 { pe, pb, roe, marketCap }
 * @param {Array} klineData K线数据 (Last 20 days)
 * @param {Array} newsData 新闻数据
 * @param {Array} concepts 股票所属概念/板块
 * @param {Array} marketIndices 大盘指数 (A股)
 * @param {Array} globalIndices 外围指数 (美股/港股)
 */
export const analyzeRisksWithLLM = async (
    stockInfo,
    fundamentalInfo,
    klineData,
    newsData,
    concepts = [],
    marketIndices = [],
    globalIndices = []
) => {
    // 1. 数据预处理
    const recentData = klineData ? klineData.slice(-20) : [];
    // 计算技术指标 (New Strategy Feature)
    const macd = calculateMACD(klineData);
    const boll = calculateBOLL(klineData);
    const rsi = calculateRSI(klineData);

    // 获取最新状态 (Last 1)
    const lastIdx = klineData.length - 1;
    const lastRSI = rsi && rsi[lastIdx] ? rsi[lastIdx].toFixed(2) : "N/A";
    const macdState =
        macd && macd.diff[lastIdx] > macd.dea[lastIdx]
            ? "MACD金叉 (多头主导)"
            : "MACD死叉 (空头主导)";

    const lastClose = stockInfo.price;
    const upper = boll && boll.upper ? boll.upper[lastIdx] : null;
    const lower = boll && boll.lower ? boll.lower[lastIdx] : null;

    let bollState = "布林带通道内 (正常波动)";
    if (upper && lastClose > upper) bollState = "突破布林上轨 (超买警示)";
    if (lower && lastClose < lower) bollState = "跌破布林下轨 (超卖机会)";

    const technicalSummary = recentData
        .map(
            (d) =>
                `日期:${d[0]} 收盘:${d[2]} 涨跌:${(
                    ((d[2] - d[1]) / d[1]) *
                    100
                ).toFixed(2)}% 量:${d[5]}`
        )
        .join("\n");

    // 2. 格式化上下文
    let newsContext = "暂无近期重大新闻。";
    if (newsData && newsData.length > 0) {
        newsContext = newsData
            .slice(0, 8)
            .map(
                (
                    n,
                    i // 增加新闻条数
                ) => `${i + 1}. [${n.date}] ${n.title}`
            )
            .join("\n");
    }

    const conceptStr = concepts.join(", ") || "未知板块";
    const marketStr = marketIndices
        .map(
            (m) =>
                `${m.name}:${m.changePercent > 0 ? "+" : ""}${m.changePercent}%`
        )
        .join(" | ");
    const globalStr =
        globalIndices.length > 0
            ? globalIndices
                  .map(
                      (m) =>
                          `${m.name}:${m.changePercent > 0 ? "+" : ""}${
                              m.changePercent
                          }%`
                  )
                  .join(" | ")
            : "暂无实时外围数据(假设正常波动)";

    // 3. 构建超级 Prompt (Strategy Upgrade: CoT + Persona Debate)
    const systemPrompt = `你是一位拥有20年全球视野的顶级量化风控专家。你的决策逻辑遵循 "Chain of Thought" (CoT) 模式，通过多空辩论（Bear/Bull Debate）来得出结论。绝不模棱两可。`;

    const userPrompt = `
    请对【${stockInfo.name}】(${stockInfo.code}) 进行深度风险评估。

    【核心数据】
    - 所属板块: ${conceptStr}
    - A股环境: ${marketStr}
    - 外围环境: ${globalStr}
    - 现价: ${stockInfo.price} (涨幅: ${stockInfo.changePercent}%)
    - 估值: PE(TTM) ${fundamentalInfo.pe}, PB ${fundamentalInfo.pb}, 市值 ${fundamentalInfo.marketCap}

    【量化指标状态 (关键)】
    - MACD趋势: ${macdState}
    - 布林带位置: ${bollState}
    - RSI相对强弱: ${lastRSI} ( >70超买, <30超卖)

    【近期量价 (20日)】
    ${technicalSummary}

    【舆情新闻】
    ${newsContext}

    【深度分析指令 - 遵循以下思维链】
    1. **多空辩论 (Bear vs Bull)**：
       - **多头(Bull)**：列出3个买入理由（结合全球科技映射、A股板块轮动、MACD金叉等）。
       - **空头(Bear)**：列出3个卖出理由（结合估值泡沫、RSI超买、缩量滞涨等）。
       - **裁判结论**：谁的逻辑在当前市场环境下更强？
    2. **情景推演 (Scenario Planning)**：
       - 预测未来3天的三种走势概率：上涨(%)、震荡(%)、下跌(%)。并给出最坏情况下的止损逻辑。
    3. **全球与资金联动**：
       - 美股映射效应分析（如AppLovin/Tesla对标）。
       - 资金意图：是主力护盘还是诱多出货？
    4. **最终定性**：基于上述辩论与推演，给出操作建议。

    【输出格式 (JSON Only)】
    {
      "score": 0-100,
      "riskLevel": "低/中/高风险",
      "summary": "基于多空侧重的核心点评",
      "fundamentalAnalysis": "基本面分析 (含外围映射)",
      "technicalAnalysis": "技术面分析 (多空辩论结果，需包含 MACD/RSI 解读)",
      "negativeAlerts": ["警报1"...],
      "riskFactors": { "market": 0-10, "valuation": 0-10, "financial": 0-10, "sentiment": 0-10, "liquidity": 0-10 },
      "suggestion": "买入/增持/持有/减持/卖出",
      "confidence": "信心%"
    }
  `;

    try {
        const response = await axios.post(
            LLM_CONFIG.baseURL,
            {
                model: "deepseek-chat",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt },
                ],
                temperature: 0.3,
                stream: false,
                response_format: { type: "json_object" },
            },
            {
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${LLM_CONFIG.apiKey}`,
                },
            }
        );

        const content = response.data.choices[0].message.content;
        const jsonStr = content.replace(/```json|```/g, "").trim();
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error("DeepSeek API Call Failed:", error);
        return fallbackAnalysis();
    }
};

const fallbackAnalysis = () => {
    return {
        score: 50,
        riskLevel: "未知",
        summary: "AI 分析服务暂时不可用，建议检查网络或密钥。",
        fundamentalAnalysis: "无法获取基本面数据分析。",
        technicalAnalysis: "无法获取技术面数据分析。",
        negativeAlerts: [],
        riskFactors: {
            market: 5,
            valuation: 5,
            financial: 5,
            sentiment: 5,
            liquidity: 5,
        },
        suggestion: "观望",
        confidence: "0%",
    };
};
