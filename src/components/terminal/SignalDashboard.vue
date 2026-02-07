<script setup>
import { defineProps } from 'vue'

const props = defineProps({
    t0Signal: {
        type: Object,
        default: null
    },
    aiReport: {
        type: Object,
        default: null
    }
})
</script>

<template>
    <div class="panel-section signal-section">
        <h3>AI 决策信号 (DECISION)</h3>

        <div class="ai-dashboard">
            <!-- High Priority Signal -->
            <div v-if="t0Signal && t0Signal.action !== 'HOLD'" class="signal-card flash-alert">
                <div class="card-header">
                    <span class="pulse-icon red"></span>
                    <span class="sig-title">QUANT INTERVENTION</span>
                </div>
                <div class="main-action" :class="t0Signal.action === 'BUY' ? 'color-long' : 'color-short'">
                    {{ t0Signal.action }}
                </div>
                <div class="sig-reason">{{ t0Signal.message }}</div>
                <div class="confidence-bar">
                    <div class="fill" :style="{width: (t0Signal.confidence * 100) + '%'}"></div>
                </div>
            </div>

            <!-- Standard Verdict -->
            <div class="signal-card standard" v-else>
                <div class="card-header">
                    <span class="pulse-icon cyan"></span>
                    <span class="sig-title">STRATEGY ENGINE</span>
                </div>

                <div v-if="aiReport" class="verdict-content">
                    <div class="main-action" :class="{
                         'color-long': aiReport.suggestion.includes('买') || aiReport.suggestion.includes('增'),
                         'color-short': aiReport.suggestion.includes('卖') || aiReport.suggestion.includes('减'),
                         'color-neutral': !aiReport.suggestion.includes('买') && !aiReport.suggestion.includes('卖')
                     }">
                        {{ aiReport.suggestion }}
                    </div>
                    <div class="conf-stat">
                        <span>信心指数</span>
                        <div class="conf-dots">
                            <span v-for="n in 5" :key="n" class="dot" :class="{active: n <= Math.round(parseFloat(aiReport.confidence)/20)}"></span>
                        </div>
                        <span class="val">{{ aiReport.confidence }}</span>
                    </div>
                    <div class="last-updated">最后更新: 刚刚</div>
                </div>

                <div v-else class="verdict-loading">
                    <div class="scan-line"></div>
                    <div class="text">DEEPSEEK R1 INFERENCING...</div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.panel-section {
    flex: 1;
    min-width: 240px;
    border-right: 1px solid #333;
    padding: 12px;
    display: flex;
    flex-direction: column;
}

.panel-section h3 {
    margin: 0 0 12px 0;
    font-size: 12px;
    color: #666;
    font-weight: normal;
}

/* AI Dashboard Styles */
.ai-dashboard {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
}
.signal-card {
    background: rgba(0, 20, 30, 0.4);
    border: 1px solid rgba(0, 243, 255, 0.2);
    padding: 12px;
    position: relative;
    overflow: hidden;
}

/* Flashing Alert Card */
.signal-card.flash-alert {
    background: rgba(255, 0, 60, 0.1);
    border: 1px solid #ff003c;
    animation: alert-pulse 2s infinite;
}
@keyframes alert-pulse {
    0% {
        box-shadow: 0 0 5px rgba(255, 0, 60, 0.1);
        border-color: rgba(255, 0, 60, 0.5);
    }
    50% {
        box-shadow: 0 0 15px rgba(255, 0, 60, 0.3);
        border-color: #ff003c;
    }
    100% {
        box-shadow: 0 0 5px rgba(255, 0, 60, 0.1);
        border-color: rgba(255, 0, 60, 0.5);
    }
}

.card-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    padding-bottom: 4px;
}
.sig-title {
    font-size: 10px;
    letter-spacing: 1px;
    color: #888;
    text-transform: uppercase;
}
.pulse-icon {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #555;
    box-shadow: 0 0 5px currentColor;
    animation: blink 1s infinite;
}
.pulse-icon.red {
    background: #ff003c;
    color: #ff003c;
}
.pulse-icon.cyan {
    background: #00f3ff;
    color: #00f3ff;
}

.main-action {
    font-size: 24px;
    font-weight: 800;
    text-align: center;
    margin: 8px 0;
    letter-spacing: 2px;
    text-shadow: 0 0 10px currentColor;
}
.color-long {
    color: #ff3333;
}
.color-short {
    color: #00cc00;
}
.color-neutral {
    color: #aaa;
}

.sig-reason {
    font-size: 11px;
    color: #ccc;
    line-height: 1.3;
    margin-bottom: 8px;
    text-align: center;
}
.confidence-bar {
    height: 4px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 2px;
    overflow: hidden;
}
.confidence-bar .fill {
    height: 100%;
    background: #ff003c;
    box-shadow: 0 0 5px #ff003c;
}

/* Standard Verdict Styles */
.verdict-content {
    text-align: center;
}
.conf-stat {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 8px;
    font-size: 10px;
    color: #888;
    margin-top: 8px;
}
.conf-dots {
    display: flex;
    gap: 2px;
}
.conf-dots .dot {
    width: 3px;
    height: 6px;
    background: #333;
    transform: skewX(-20deg);
}
.conf-dots .dot.active {
    background: #00f3ff;
    box-shadow: 0 0 4px #00f3ff;
}
.last-updated {
    text-align: right;
    font-size: 9px;
    color: #444;
    margin-top: 8px;
}

.verdict-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 80px;
    color: #555;
    font-size: 10px;
}
.scan-line {
    width: 60%;
    height: 2px;
    background: #00f3ff;
    box-shadow: 0 0 10px #00f3ff;
    animation: loading-scan 1s infinite alternate;
    margin-bottom: 10px;
}
@keyframes loading-scan {
    0% {
        opacity: 0.3;
        width: 20%;
    }
    100% {
        opacity: 1;
        width: 60%;
    }
}
</style>