import axios from "axios";
import {
    calculateMACD,
    calculateBOLL,
    calculateRSI,
} from "../utils/indicators";

// ==============================================================================
// 配置区：DeepSeek API
// ==============================================================================
// 必须在 .env.local 中设置 VUE_APP_DEEPSEEK_API_KEY=sk-xxx
const API_KEY = process.env.VUE_APP_DEEPSEEK_API_KEY;
if (!API_KEY) {
    console.error("[aiService] VUE_APP_DEEPSEEK_API_KEY 未配置，AI 分析功能不可用。请在 .env.local 中设置该变量。");
}

const LLM_CONFIG = {
    apiKey: API_KEY,
    baseURL: "https://api.deepseek.com/chat/completions",
    model: "deepseek-chat", // 可换 deepseek-reasoner (R1)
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
    globalIndices = [],
    macroNews = [],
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

    // Detect if potential Limit Up (Simple heuristic: > 9.0%)
    const isLimitUp = parseFloat(stockInfo.changePercent) > 9.0;

    let bollState = "布林带通道内 (正常波动)";
    // 如果是涨停/强势，突破上轨是好事，不是警示
    if (upper && lastClose > upper)
        bollState = isLimitUp
            ? "突破上轨 (强势主升浪)"
            : "突破布林上轨 (超买警示)";
    if (lower && lastClose < lower) bollState = "跌破布林下轨 (超卖机会)";

    const technicalSummary = recentData
        .map(
            (d, idx, arr) => {
                const prevClose = idx > 0 ? arr[idx - 1][2] : d[1]; // 用前一日收盘价，首条用开盘价近似
                const change = prevClose > 0 ? ((d[2] - prevClose) / prevClose * 100).toFixed(2) : "0.00";
                return `日期:${d[0]} 收盘:${d[2]} 涨跌:${change}% 量:${d[5]}`;
            },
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
                    i, // 增加新闻条数
                ) => `${i + 1}. [${n.date}] ${n.title}`,
            )
            .join("\n");
    }

    const conceptStr = concepts.join(", ") || "未知板块";
    const marketStr = marketIndices
        .map(
            (m) =>
                `${m.name}:${m.changePercent > 0 ? "+" : ""}${
                    m.changePercent
                }%`,
        )
        .join(" | ");
    const globalStr =
        globalIndices.length > 0
            ? globalIndices
                  .map(
                      (m) =>
                          `${m.name}:${m.changePercent > 0 ? "+" : ""}${
                              m.changePercent
                          }%`,
                  )
                  .join(" | ")
            : "暂无实时外围数据(假设正常波动)";

    const macroStr =
        macroNews.length > 0
            ? macroNews
                  .slice(0, 8)
                  .map((n, i) => `${i + 1}. [${n.date}] ${n.title}`)
                  .join("\n")
            : "暂无宏观要闻数据。";

    // 3. 构建超级 Prompt (DeepSeek Optimized)
    const systemPrompt = `你是一位拥有20年全球视野的顶级量化风控专家。你的决策逻辑遵循 "Chain of Thought" (CoT) 模式。目前正在使用 DeepSeek 模型进行深度推理。

    【输出格式要求 - CRITICAL】
    请直接输出标准 JSON 格式数据，不要包含 Markdown 格式（如 \`\`\`json ... \`\`\`），不要包含其他废话。
    JSON 结构模板：
    {
        "score": 85,
        "riskLevel": "低风险",
        "summary": "简短总结(30字内)",
        "fundamentalAnalysis": "基本面分析...",
        "technicalAnalysis": "技术面分析...",
        "supportPrice": 10.5,
        "pressurePrice": 12.8,
        "idealBuyPrice": 10.2,
        "secondBuyPrice": 9.8,
        "stopLoss": 9.3,
        "takeProfit": 11.5,
        "riskFactors": {
            "market": 3,
            "valuation": 4,
            "financial": 2,
            "sentiment": 7,
            "liquidity": 3
        },
        "negativeAlerts": ["风险预警1"],
        "suggestion": "买入",
        "confidence": "88%"
    }

    【核心原则 - 必须严格执行】
    1. **区分策略属性**：如果股票处于涨停或极度强势状态(涨幅>9%)，必须切换为"动量/打板策略"视角！此时RSI高位(>80)和突破布林上轨是极佳的"强者恒强"信号，绝不能视为高风险或卖出信号。仅当出现放量炸板、高位长上影线时才提示风险。
    2. **常规状态**：对于普通震荡股票(涨幅<5%)，遵循RSI超买超卖的均值回归逻辑。
    3. **辩证分析**：通过多空辩论（Bear/Bull Debate）来得出结论。
    4. **宏观优先级**：若【宏观环境】中出现以下关键词，必须在 negativeAlerts 中明确列出并拉高 market 风险分：地缘冲突/战争升级、美联储加息/不降息、汇率大幅贬值、系统性金融风险、贸易制裁。宏观黑天鹅事件权重高于技术面信号。`;

    const userPrompt = `
    请对【${stockInfo.name}】(${stockInfo.code}) 进行深度风险评估。${
        isLimitUp ? "【注意：该股疑似涨停/强势股，请应用动量策略】" : ""
    }

    【核心数据】
    - 所属板块: ${conceptStr}
    - A股环境: ${marketStr}
    - 外围环境: ${globalStr}
    - 现价: ${stockInfo.price} (涨幅: ${stockInfo.changePercent}%) ${
        isLimitUp ? "!!! 强势/涨停 !!!" : ""
    }
    - 估值: PE(TTM) ${fundamentalInfo.pe}, PB ${fundamentalInfo.pb}, 市值 ${
        fundamentalInfo.marketCap
    }

    【量化指标状态 (关键)】
    - MACD趋势: ${macdState}
    - 布林带位置: ${bollState}
    - RSI相对强弱: ${lastRSI} ( >70超买, <30超卖)

    【近期量价 (20日)】
    ${technicalSummary}

    【舆情新闻】
    ${newsContext}

    【宏观环境 (全球热点/政策风险)】
    ${macroStr}

    【深度分析指令 - 遵循以下思维链】
    1. **多空辩论 (Bear vs Bull)**：
       - **多头(Bull)**：列出3个买入理由（结合全球科技映射、A股板块轮动、MACD金叉等）。
       - **空头(Bear)**：列出3个卖出理由（结合估值泡沫、RSI超买、缩量滞涨等）。
       - **裁判结论**：谁的逻辑在当前市场环境下更强？
    2. **情景推演 (Scenario Planning)**：
       - 预测未来3天的三种走势概率：上涨(%)、震荡(%)、下跌(%)。并给出最坏情况下的止损逻辑。
    3. **全球与资金联动**：
       - 美股映射效应分析（如AppLovin/Tesla对标）。
    4. **行为金融学与主力博弈 (Behavioral Psychology)**：
       - **散户心理**：分析当前的 FOMO 情绪级、锚定效应（持仓成本导致的抛压/死扛）以及羊群效应。
       - **主力博弈**：结合量能形态，推测主力是在"诱多"(False Breakout)、"洗盘"(Wash Trading) 还是"出货"(Distribution)。判断当前是处于筹码收集期还是派发期。
       - 资金意图：是主力护盘还是诱多出货？
    4. **最终定性**：基于上述辩论与推演，给出操作建议。

    【输出格式 (JSON Only)】
    {
      "score": 0-100,
      "riskLevel": "低/中/高风险",
      "summary": "基于多空侧重的核心点评",
      "fundamentalAnalysis": "基本面分析 (必须分段：用 '1. ','2. ' 明确列出核心逻辑，每点之间换行)",
      "technicalAnalysis": "技术面分析 (必须分段：用 '1. ','2. ' 明确列出多空博弈点，包含MACD/RSI参数，每点之间换行)",
      "negativeAlerts": ["警报1"...],
      "riskFactors": { "market": 0-10, "valuation": 0-10, "financial": 0-10, "sentiment": 0-10, "liquidity": 0-10 },
      "suggestion": "买入/增持/持有/减持/卖出",
      "confidence": "信心%"
    }
  `;

    if (!API_KEY) {
        return fallbackAnalysis();
    }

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
            },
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
        supportPrice: null,
        pressurePrice: null,
        idealBuyPrice: null,
        secondBuyPrice: null,
        stopLoss: null,
        takeProfit: null,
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
