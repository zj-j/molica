<template>
    <div class="aq-strategy">
        <h3 class="aq-section-title">量化检测阈值配置</h3>
        <p class="aq-section-desc">调整各项量化特征的检测阈值和分值权重</p>

        <div class="aq-config-grid">
            <div class="aq-config-item" v-for="item in configItems" :key="item.key">
                <div class="aq-config-header">
                    <span class="aq-config-label">{{ item.label }}</span>
                    <span class="aq-config-score">{{ item.score }}分</span>
                </div>
                <div class="aq-config-control">
                    <input
                        type="range"
                        :min="item.min"
                        :max="item.max"
                        :step="item.step"
                        :value="quantConfig[item.key]"
                        @input="updateField(item.key, $event.target.value)"
                        class="aq-slider"
                    />
                    <div class="aq-config-value">
                        <input
                            type="number"
                            :value="quantConfig[item.key]"
                            @change="updateField(item.key, $event.target.value)"
                            class="aq-config-input"
                        />
                        <span class="aq-config-unit">{{ item.unit }}</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="aq-config-actions">
            <button class="aq-btn aq-btn--default" @click="resetConfig">恢复默认</button>
            <span class="aq-config-tip">修改后将自动保存，下次扫描时生效</span>
        </div>

        <div class="aq-config-preview">
            <h4>当前阈值预览</h4>
            <div class="aq-preview-items">
                <div class="aq-preview-item">
                    <span>换手率</span>
                    <span>&gt;{{ quantConfig.turnoverHigh }}% (+40) | &gt;{{ quantConfig.turnoverMid }}% (+30) | &gt;{{ quantConfig.turnoverLow }}% (+20)</span>
                </div>
                <div class="aq-preview-item">
                    <span>涨跌幅</span>
                    <span>&gt;{{ quantConfig.changeHigh }}% (+30) | &gt;{{ quantConfig.changeLow }}% (+20)</span>
                </div>
                <div class="aq-preview-item">
                    <span>振幅</span>
                    <span>&gt;{{ quantConfig.amplitudeThreshold }}% (+20)</span>
                </div>
                <div class="aq-preview-item">
                    <span>成交量</span>
                    <span>&gt;{{ (quantConfig.volumeThreshold / 10000).toFixed(0) }}万 (+10)</span>
                </div>
                <div class="aq-preview-item aq-preview-item--highlight">
                    <span>合格分数线</span>
                    <span>{{ quantConfig.qualifyScore }}分</span>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { useAntiQuant } from '@/composables/useAntiQuant'

const { quantConfig, updateConfig, resetConfig } = useAntiQuant()

const configItems = [
    { key: 'turnoverHigh',       label: '换手率(高)',  score: 40, min: 10, max: 50, step: 1, unit: '%' },
    { key: 'turnoverMid',        label: '换手率(中)',  score: 30, min: 5,  max: 30, step: 1, unit: '%' },
    { key: 'turnoverLow',        label: '换手率(低)',  score: 20, min: 3,  max: 20, step: 1, unit: '%' },
    { key: 'changeHigh',         label: '涨跌幅(高)', score: 30, min: 5,  max: 20, step: 0.5, unit: '%' },
    { key: 'changeLow',          label: '涨跌幅(低)', score: 20, min: 2,  max: 10, step: 0.5, unit: '%' },
    { key: 'amplitudeThreshold', label: '振幅阈值',   score: 20, min: 3,  max: 20, step: 0.5, unit: '%' },
    { key: 'volumeThreshold',    label: '成交量阈值', score: 10, min: 100000, max: 2000000, step: 50000, unit: '' },
    { key: 'qualifyScore',       label: '合格分数线', score: '-', min: 20, max: 80, step: 5, unit: '分' },
]

const updateField = (key, value) => {
    updateConfig({ [key]: parseFloat(value) })
}
</script>

<style scoped>
.aq-strategy {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title {
    font-size: 16px;
    font-weight: 600;
    color: #52c41a;
    margin: 0 0 4px;
}
.aq-section-desc {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.45);
    margin: 0 0 12px;
}
.aq-config-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    margin-bottom: 12px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
}
.aq-config-item {
    background: rgba(0, 0, 0, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 10px;
}
.aq-config-header {
    display: flex;
    justify-content: space-between;
    margin-bottom: 8px;
}
.aq-config-label {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.85);
    font-weight: 500;
}
.aq-config-score {
    font-size: 12px;
    color: #52c41a;
    font-family: var(--font-mono);
}
.aq-config-control {
    display: flex;
    align-items: center;
    gap: 12px;
}
.aq-slider {
    flex: 1;
    -webkit-appearance: none;
    height: 4px;
    background: rgba(255, 255, 255, 0.15);
    border-radius: 2px;
    outline: none;
}
.aq-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 14px;
    height: 14px;
    background: #52c41a;
    border-radius: 50%;
    cursor: pointer;
}
.aq-config-value {
    display: flex;
    align-items: center;
    gap: 4px;
}
.aq-config-input {
    width: 70px;
    padding: 4px 8px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    color: #fff;
    font-size: 13px;
    font-family: var(--font-mono);
    text-align: right;
}
.aq-config-unit {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.45);
    min-width: 16px;
}
.aq-config-actions {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 12px;
}
.aq-btn {
    padding: 8px 24px;
    border: none;
    border-radius: 4px;
    font-size: 13px;
    cursor: pointer;
    font-weight: 500;
}
.aq-btn--default {
    background: rgba(255, 255, 255, 0.1);
    color: rgba(255, 255, 255, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.2);
}
.aq-btn--default:hover { background: rgba(255, 255, 255, 0.15); }
.aq-config-tip {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.35);
}
.aq-config-preview {
    background: rgba(0, 0, 0, 0.15);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 8px;
    padding: 12px;
    flex-shrink: 0;
}
.aq-config-preview h4 {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.65);
    margin: 0 0 12px;
}
.aq-preview-items {
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.aq-preview-item {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: rgba(255, 255, 255, 0.55);
    padding: 4px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.aq-preview-item--highlight {
    color: #52c41a;
    font-weight: 600;
}
</style>
