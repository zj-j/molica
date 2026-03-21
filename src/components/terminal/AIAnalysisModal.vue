<script setup>
const props = defineProps({
    show: { type: Boolean, default: false },
    isAnalyzing: { type: Boolean, default: false },
    aiReport: { type: Object, default: null },
    hackerLines: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'refresh'])

const riskKeyMap = {
    market: '市场风险',
    valuation: '估值风险',
    financial: '财务风险',
    sentiment: '情绪风险',
    liquidity: '流动性',
}
const getRiskLabel = (key) => riskKeyMap[key] || key

const HIGHLIGHT_TERMS = /但是|然而|风险|优势|总结|建议|关注|多头|空头|MACD|RSI/g

const formatAnalysis = (text) => {
    if (!text) return []
    const lines = text.split(/[\n\r]+/).filter(l => l.trim())
    return lines.map(line => {
        const numberedMatch = line.match(/^([1-9]\.) (.+)/)
        const content = numberedMatch ? numberedMatch[2] : line
        const label = numberedMatch ? numberedMatch[1] : null
        const tokens = []
        let last = 0
        let m
        HIGHLIGHT_TERMS.lastIndex = 0
        while ((m = HIGHLIGHT_TERMS.exec(content)) !== null) {
            if (m.index > last) tokens.push({ text: content.slice(last, m.index), highlight: false })
            tokens.push({ text: m[0], highlight: true })
            last = m.index + m[0].length
        }
        if (last < content.length) tokens.push({ text: content.slice(last), highlight: false })
        return { numbered: !!numberedMatch, label, tokens }
    })
}
</script>

<template>
    <div v-if="show" class="modal-overlay" @click.self="emit('close')">
        <div class="modal-content glass-effect">
            <div class="modal-header">
                <h2>智能风险评估终端 (RISK ASSESSMENT)</h2>
                <div class="modal-header-actions">
                    <button class="refresh-btn" @click="emit('refresh')" :disabled="isAnalyzing" title="强制重新分析">
                        <span :class="{ spinning: isAnalyzing }">↻</span> 刷新
                    </button>
                    <button class="close-btn" @click="emit('close')" aria-label="关闭分析弹窗">×</button>
                </div>
            </div>

            <div v-if="isAnalyzing" class="hacker-container">
                <div class="cyber-scan-line"></div>
                <div class="hacker-console">
                    <div v-for="(line, idx) in hackerLines" :key="idx" class="console-line">{{ line }}</div>
                    <div class="typing-cursor">█</div>
                </div>
            </div>

            <div v-else-if="aiReport" class="report-content">
                <div class="score-card">
                    <div class="score-circle">
                        <span class="score-val">{{ aiReport.score }}</span>
                        <span class="score-label">综合评分</span>
                    </div>
                    <div class="main-verdict">
                        <div class="risk-badge" :class="aiReport.riskLevel === '高风险' ? 'risk-high' : aiReport.riskLevel === '中风险' ? 'risk-medium' : 'risk-low'">
                            {{ aiReport.riskLevel }}
                        </div>
                        <h3>{{ aiReport.suggestion }} <span class="confidence">信心指数: {{ aiReport.confidence }}</span></h3>
                        <p class="summary">{{ aiReport.summary }}</p>
                    </div>
                </div>

                <div class="risk-grid">
                    <div class="risk-item" v-for="(val, key) in aiReport.riskFactors" :key="key">
                        <label>{{ getRiskLabel(key) }}</label>
                        <div class="progress-bar">
                            <div class="fill" :style="{ width: val * 10 + '%', background: val > 7 ? 'var(--danger)' : 'var(--accent)' }"></div>
                        </div>
                        <span class="val">{{ val }}/10</span>
                    </div>
                </div>

                <div v-if="aiReport.negativeAlerts && aiReport.negativeAlerts.length > 0" class="alert-box">
                    <h4>重大风险预警 (NEGATIVE ALERTS)</h4>
                    <ul>
                        <li v-for="alert in aiReport.negativeAlerts" :key="alert">{{ alert }}</li>
                    </ul>
                </div>

                <div class="analysis-text">
                    <div class="box">
                        <h4>基本面深度分析 (杜邦视角)</h4>
                        <div class="text-content">
                            <p v-for="(para, i) in formatAnalysis(aiReport.fundamentalAnalysis)" :key="i" class="analysis-para">
                                <span v-if="para.numbered" class="para-num">{{ para.label }}</span>
                                <span v-for="(tok, j) in para.tokens" :key="j" :class="{ 'kw-highlight': tok.highlight }">{{ tok.text }}</span>
                            </p>
                        </div>
                    </div>
                    <div class="box">
                        <h4>技术面趋势研判</h4>
                        <div class="text-content">
                            <p v-for="(para, i) in formatAnalysis(aiReport.technicalAnalysis)" :key="i" class="analysis-para">
                                <span v-if="para.numbered" class="para-num">{{ para.label }}</span>
                                <span v-for="(tok, j) in para.tokens" :key="j" :class="{ 'kw-highlight': tok.highlight }">{{ tok.text }}</span>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 5, 10, 0.9);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: var(--z-overlay, 1000);
}
.modal-content {
    width: 900px;
    max-width: 95vw;
    max-height: 90vh;
    overflow-y: auto;
    background: rgba(10, 12, 16, 0.95);
    border: 1px solid var(--accent, #00f3ff);
    box-shadow: 0 0 30px rgba(67, 214, 255, 0.2), inset 0 0 20px rgba(67, 214, 255, 0.05);
    animation: slideIn 0.2s ease-out;
    position: relative;
}
@keyframes slideIn {
    from { transform: scale(0.95) translateY(20px); opacity: 0; }
    to   { transform: scale(1) translateY(0); opacity: 1; }
}
.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 24px;
    border-bottom: 1px solid rgba(67, 214, 255, 0.3);
    background: linear-gradient(90deg, rgba(67, 214, 255, 0.1), transparent);
    position: sticky;
    top: 0;
    z-index: 10;
    backdrop-filter: blur(10px);
}
.modal-header h2 {
    margin: 0;
    font-size: 18px;
    color: var(--text-1);
    letter-spacing: 2px;
    text-transform: uppercase;
    text-shadow: 0 0 10px rgba(67, 214, 255, 0.8);
    display: flex;
    align-items: center;
    gap: 10px;
}
.modal-header h2::before {
    content: "";
    display: block;
    width: 4px;
    height: 16px;
    background: var(--accent);
    box-shadow: 0 0 8px var(--accent);
}
.modal-header-actions { display: flex; align-items: center; gap: 8px; }
.refresh-btn {
    background: rgba(67, 214, 255, 0.08);
    border: 1px solid rgba(67, 214, 255, 0.3);
    color: var(--accent);
    font-size: 12px;
    padding: 0 12px;
    height: 30px;
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    transition: all 0.2s;
    letter-spacing: 1px;
}
.refresh-btn:hover:not(:disabled) { background: rgba(67, 214, 255, 0.18); box-shadow: 0 0 8px rgba(67, 214, 255, 0.3); }
.refresh-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.refresh-btn .spinning { display: inline-block; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.close-btn {
    background: none;
    border: 1px solid transparent;
    color: var(--text-3);
    font-size: 24px;
    cursor: pointer;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
}
.close-btn:hover { color: var(--danger); border-color: var(--danger); box-shadow: 0 0 8px rgba(255, 84, 104, 0.5); background: rgba(255, 84, 104, 0.1); }

/* Hacker Effect */
.hacker-container {
    padding: 20px;
    height: 300px;
    background: #000;
    position: relative;
    overflow: hidden;
    border: 1px solid #333;
    display: flex;
    flex-direction: column;
    font-family: var(--font-mono);
}
.hacker-container::before {
    content: " ";
    display: block;
    position: absolute;
    inset: 0;
    background: linear-gradient(rgba(18,16,16,0) 50%, rgba(0,0,0,0.25) 50%), linear-gradient(90deg, rgba(255,0,0,0.06), rgba(0,255,0,0.02), rgba(0,0,255,0.06));
    background-size: 100% 2px, 3px 100%;
    z-index: 3;
    pointer-events: none;
}
.cyber-scan-line {
    position: absolute;
    top: 0; left: 0;
    width: 100%; height: 2px;
    background: var(--accent);
    box-shadow: 0 0 10px var(--accent);
    animation: scan-vertical 2s linear infinite;
    z-index: 5; opacity: 0.5;
}
@keyframes scan-vertical {
    0%   { top: 0%;   opacity: 0; }
    10%  { opacity: 1; }
    90%  { opacity: 1; }
    100% { top: 100%; opacity: 0; }
}
.hacker-console {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    color: #00ff41;
    font-size: 13px;
    line-height: 1.6;
    text-shadow: 0 0 2px rgba(0,255,65,0.5);
    z-index: 2;
}
.console-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.typing-cursor { display: inline-block; color: var(--accent); animation: blink 0.1s infinite; margin-top: 5px; }
@keyframes blink { 50% { opacity: 0; } }

/* Report */
.report-content { padding: 30px; }
.score-card {
    display: flex;
    align-items: center;
    gap: 30px;
    margin-bottom: 30px;
    padding: 25px;
    background: rgba(255,255,255,0.02);
    border: 1px solid var(--border);
    border-left: 4px solid var(--accent);
}
.score-circle {
    flex-shrink: 0;
    width: 90px; height: 90px;
    border-radius: 50%;
    border: 2px solid var(--border);
    border-top: 2px solid var(--accent);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 20px rgba(67,214,255,0.15);
}
.score-val { font-size: 28px; font-weight: bold; color: var(--text-1); text-shadow: 0 0 10px var(--accent); font-family: var(--font-ui); }
.score-label { font-size: 10px; color: var(--accent); letter-spacing: 1px; }
.main-verdict { flex: 1; min-width: 0; }
.main-verdict h3 { font-size: 24px; margin: 0 0 8px 0; color: var(--text-1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.confidence { font-size: 12px; font-weight: normal; color: var(--text-3); margin-left: 10px; }
.summary { color: var(--text-2); font-size: 14px; margin: 0; line-height: 1.5; }
.risk-badge { display: inline-block; padding: 4px 8px; font-size: 12px; margin-bottom: 8px; background: #333; border-radius: 2px; }
.risk-high { background: rgba(92,0,17,0.8); color: var(--danger); border: 1px solid var(--danger); }
.risk-medium { background: rgba(82,65,0,0.8); color: #faad14; border: 1px solid #faad14; }
.risk-low  { background: rgba(19,82,0,0.8); color: var(--success); border: 1px solid var(--success); }

.risk-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 15px; margin-bottom: 30px; background: #1a1a1a; padding: 15px; border-radius: 4px; }
.risk-item label { display: block; font-size: 10px; color: var(--text-3); margin-bottom: 6px; }
.progress-bar { height: 6px; background: #333; margin-bottom: 4px; border-radius: 3px; overflow: hidden; }
.progress-bar .fill { height: 100%; transition: width 0.5s; border-radius: 3px; }
.risk-item .val { font-size: 12px; color: var(--text-2); font-family: var(--font-mono); }

.alert-box {
    margin-bottom: 20px;
    padding: 15px;
    background: rgba(255,0,60,0.05);
    border-left: 3px solid #ff003c;
    border-top: 1px solid rgba(255,0,60,0.2);
    border-right: 1px solid rgba(255,0,60,0.2);
    border-bottom: 1px solid rgba(255,0,60,0.2);
}
.alert-box h4 { color: #ff003c; margin: 0 0 10px 0; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; }
.alert-box ul { margin: 0; padding-left: 20px; color: #ffccc7; font-size: 13px; font-family: var(--font-mono); }

.analysis-text { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.box { background: #0a0a0a; padding: 20px; border: 1px solid var(--border); border-radius: 4px; }
.box:hover { border-color: rgba(67,214,255,0.3); }
.box h4 { margin: 0 0 12px 0; font-size: 13px; color: var(--accent); text-transform: uppercase; letter-spacing: 2px; border-bottom: 1px dashed rgba(67,214,255,0.3); padding-bottom: 8px; }
.text-content { font-size: 13px; line-height: 1.6; color: var(--text-2); max-height: 400px; overflow-y: auto; padding-right: 8px; }
.text-content::-webkit-scrollbar { width: 4px; }
.text-content::-webkit-scrollbar-thumb { background: rgba(67,214,255,0.2); border-radius: 2px; }
.analysis-para { margin: 0 0 6px 0; }
.para-num { color: #00ff41; font-weight: bold; margin-right: 4px; }
.kw-highlight { color: var(--accent); }

@media (max-width: 768px) {
    .modal-content { width: 100%; height: 100%; max-height: 100vh; border-radius: 0; }
    .score-card { flex-direction: column; align-items: flex-start; gap: 15px; }
    .risk-grid { grid-template-columns: 1fr; gap: 8px; }
    .analysis-text { grid-template-columns: 1fr; }
}

@media (prefers-reduced-motion: reduce) {
    .cyber-scan-line, .typing-cursor, .spinning { animation: none; }
}
</style>
