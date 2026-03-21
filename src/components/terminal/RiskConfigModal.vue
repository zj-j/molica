<script setup>
import { reactive, watch } from 'vue'
import { RISK_DEFAULT_CONFIG } from '@/services/riskManager'

const emit = defineEmits(['close', 'save'])

const STORAGE_KEY = 'molica_risk_config'

function loadConfig() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw) return { ...RISK_DEFAULT_CONFIG, ...JSON.parse(raw) }
    } catch { /* ignore */ }
    return { ...RISK_DEFAULT_CONFIG }
}

const form = reactive(loadConfig())

function handleSave() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(form))
    emit('save', { ...form })
    emit('close')
}

function handleReset() {
    Object.assign(form, RISK_DEFAULT_CONFIG)
}

const fields = [
    { key: 'stopLossRate', label: '固定止损', unit: '%', scale: 100, min: 0.5, max: 20, step: 0.5, group: '止损/止盈' },
    { key: 'takeProfitRate', label: '固定止盈', unit: '%', scale: 100, min: 1, max: 50, step: 0.5, group: '止损/止盈' },
    { key: 'trailingStopRate', label: '移动止损回撤', unit: '%', scale: 100, min: 0.5, max: 10, step: 0.5, group: '止损/止盈' },
    { key: 'partialProfitRate', label: '分批止盈触发', unit: '%', scale: 100, min: 1, max: 20, step: 0.5, group: '止损/止盈' },
    { key: 'partialProfitRatio', label: '分批止盈比例', unit: '%', scale: 100, min: 10, max: 90, step: 10, group: '止损/止盈' },
    { key: 'maxRiskPerTrade', label: '单笔最大风险', unit: '%', scale: 100, min: 0.5, max: 10, step: 0.5, group: '仓位管理' },
    { key: 'maxPositionRate', label: '单只最大仓位', unit: '%', scale: 100, min: 5, max: 100, step: 5, group: '仓位管理' },
    { key: 'maxTotalExposure', label: '总仓位上限', unit: '%', scale: 100, min: 10, max: 100, step: 5, group: '仓位管理' },
    { key: 'maxCorrelatedRate', label: '同板块上限', unit: '%', scale: 100, min: 10, max: 100, step: 5, group: '仓位管理' },
    { key: 'riskFreeRate', label: '无风险利率', unit: '%', scale: 100, min: 0, max: 10, step: 0.1, group: '风险度量' },
    { key: 'maxDrawdownAlert', label: '回撤预警线', unit: '%', scale: 100, min: 3, max: 50, step: 1, group: '风险度量' },
]

function getDisplayVal(field) {
    return (form[field.key] * field.scale).toFixed(field.step < 1 ? 1 : 0)
}

function setFromDisplay(field, val) {
    const num = parseFloat(val)
    if (Number.isFinite(num)) {
        form[field.key] = num / field.scale
    }
}

const groups = [...new Set(fields.map(f => f.group))]
function fieldsByGroup(group) {
    return fields.filter(f => f.group === group)
}
</script>

<template>
    <div class="rc-overlay" @click.self="emit('close')">
        <div class="rc-modal">
            <div class="rc-header">
                <h2>风险参数配置</h2>
                <div class="rc-actions">
                    <button class="rc-btn rc-btn--ghost" @click="handleReset">恢复默认</button>
                    <button class="rc-btn rc-btn--close" @click="emit('close')">✕</button>
                </div>
            </div>

            <div class="rc-body">
                <div v-for="group in groups" :key="group" class="rc-group">
                    <div class="rc-groupTitle">{{ group }}</div>
                    <div v-for="f in fieldsByGroup(group)" :key="f.key" class="rc-field">
                        <label class="rc-label">{{ f.label }}</label>
                        <input
                            type="range"
                            class="rc-slider"
                            :min="f.min"
                            :max="f.max"
                            :step="f.step"
                            :value="getDisplayVal(f)"
                            @input="setFromDisplay(f, $event.target.value)"
                        />
                        <div class="rc-val">{{ getDisplayVal(f) }}{{ f.unit }}</div>
                    </div>
                </div>
            </div>

            <div class="rc-footer">
                <button class="rc-btn rc-btn--primary" @click="handleSave">保存配置</button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.rc-overlay {
    position: fixed;
    inset: 0;
    z-index: 9000;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
}

.rc-modal {
    width: 420px;
    max-height: 80vh;
    background: var(--bg-2, #0b1218);
    border: 1px solid var(--border, rgba(255,255,255,0.08));
    border-radius: 16px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.rc-header {
    padding: 16px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--border, rgba(255,255,255,0.08));
}

.rc-header h2 {
    font-size: 15px;
    font-weight: 700;
    color: var(--text-1, #ebf5ff);
    margin: 0;
}

.rc-actions {
    display: flex;
    gap: 8px;
    align-items: center;
}

.rc-body {
    padding: 16px 20px;
    overflow-y: auto;
    flex: 1;
}

.rc-group {
    margin-bottom: 16px;
}

.rc-groupTitle {
    font-size: 11px;
    color: var(--text-3, rgba(235,245,255,0.32));
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 10px;
}

.rc-field {
    display: grid;
    grid-template-columns: 100px 1fr 56px;
    gap: 10px;
    align-items: center;
    margin-bottom: 8px;
}

.rc-label {
    font-size: 12px;
    color: var(--text-2, rgba(235,245,255,0.65));
}

.rc-slider {
    width: 100%;
    accent-color: #43d6ff;
    cursor: pointer;
}

.rc-val {
    font-family: var(--font-mono, monospace);
    font-size: 12px;
    color: var(--text-1, #ebf5ff);
    text-align: right;
}

.rc-footer {
    padding: 12px 20px;
    border-top: 1px solid var(--border, rgba(255,255,255,0.08));
    display: flex;
    justify-content: flex-end;
}

.rc-btn {
    padding: 6px 14px;
    border-radius: 8px;
    font-size: 12px;
    cursor: pointer;
    border: 1px solid var(--border, rgba(255,255,255,0.08));
    background: transparent;
    color: var(--text-2, rgba(235,245,255,0.65));
    transition: all 0.2s;
}

.rc-btn:hover {
    color: var(--text-1, #ebf5ff);
    border-color: rgba(67, 214, 255, 0.45);
}

.rc-btn--primary {
    background: rgba(67, 214, 255, 0.15);
    border-color: rgba(67, 214, 255, 0.35);
    color: #43d6ff;
}

.rc-btn--primary:hover {
    background: rgba(67, 214, 255, 0.25);
}

.rc-btn--close {
    border: none;
    font-size: 16px;
    padding: 4px 8px;
}

.rc-btn--ghost {
    border: none;
    font-size: 11px;
    opacity: 0.7;
}

.rc-btn--ghost:hover {
    opacity: 1;
}
</style>
