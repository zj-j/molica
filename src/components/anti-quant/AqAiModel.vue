<template>
    <div class="aq-model">
        <h3 class="aq-section-title">AI模型公式</h3>
        <p class="aq-section-desc">可视化评分模型编辑器 — 调整各因子权重和阈值，对比默认模型</p>

        <div class="aq-model-grid">
            <!-- 模型编辑器 -->
            <div class="aq-model-editor">
                <h4>评分因子配置</h4>
                <div v-for="factor in modelFactors" :key="factor.id" class="aq-factor">
                    <div class="aq-factor-header">
                        <span class="aq-factor-name">{{ factor.name }}</span>
                        <label class="aq-factor-toggle">
                            <input type="checkbox" v-model="factor.enabled" />
                            <span>{{ factor.enabled ? '启用' : '禁用' }}</span>
                        </label>
                    </div>
                    <div class="aq-factor-controls" v-if="factor.enabled">
                        <div class="aq-factor-row">
                            <span class="aq-factor-label">权重</span>
                            <input type="range" min="0" max="100" v-model.number="factor.weight" class="aq-slider" />
                            <span class="aq-factor-val">{{ factor.weight }}%</span>
                        </div>
                        <div class="aq-factor-row">
                            <span class="aq-factor-label">阈值</span>
                            <input type="number" v-model.number="factor.threshold" class="aq-factor-input" />
                        </div>
                    </div>
                </div>

                <div class="aq-model-actions">
                    <button class="aq-btn aq-btn--green" @click="saveModel">保存模型</button>
                    <button class="aq-btn aq-btn--default" @click="resetModel">恢复默认</button>
                    <button class="aq-btn aq-btn--outline" @click="exportModel">导出JSON</button>
                    <label class="aq-btn aq-btn--outline">
                        导入JSON
                        <input type="file" accept=".json" @change="importModel" style="display:none" />
                    </label>
                </div>
            </div>

            <!-- 模型对比 -->
            <div class="aq-model-compare">
                <h4>模型对比预览</h4>
                <div class="aq-compare-table">
                    <div class="aq-compare-row aq-compare-header">
                        <span>因子</span>
                        <span>默认</span>
                        <span>自定义</span>
                    </div>
                    <div v-for="factor in modelFactors" :key="'c-' + factor.id" class="aq-compare-row">
                        <span class="aq-compare-name">{{ factor.name }}</span>
                        <span class="aq-compare-default">{{ factor.defaultWeight }}%</span>
                        <span class="aq-compare-custom" :class="{ 'val-changed': factor.weight !== factor.defaultWeight }">
                            {{ factor.enabled ? factor.weight + '%' : '禁用' }}
                        </span>
                    </div>
                </div>

                <div class="aq-model-total">
                    <span>总权重</span>
                    <span :class="{ 'val-warn': totalWeight !== 100 }">{{ totalWeight }}%</span>
                </div>
                <p v-if="totalWeight !== 100" class="aq-model-warn">建议权重总和为100%</p>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const STORAGE_KEY = 'molica_aq_model'

const defaultFactors = [
    { id: 'turnover', name: '换手率', weight: 30, threshold: 10, defaultWeight: 30, enabled: true },
    { id: 'change', name: '涨跌幅', weight: 25, threshold: 5, defaultWeight: 25, enabled: true },
    { id: 'amplitude', name: '振幅', weight: 15, threshold: 8, defaultWeight: 15, enabled: true },
    { id: 'volume', name: '成交量', weight: 10, threshold: 500000, defaultWeight: 10, enabled: true },
    { id: 'pe', name: '市盈率', weight: 10, threshold: 30, defaultWeight: 10, enabled: true },
    { id: 'momentum', name: '动量因子', weight: 10, threshold: 3, defaultWeight: 10, enabled: true },
]

const loadModel = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw) return JSON.parse(raw)
    } catch { /* ignore */ }
    return defaultFactors.map(f => ({ ...f }))
}

const modelFactors = ref(loadModel())

const totalWeight = computed(() =>
    modelFactors.value.filter(f => f.enabled).reduce((sum, f) => sum + f.weight, 0)
)

const saveModel = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(modelFactors.value))
}

const resetModel = () => {
    modelFactors.value = defaultFactors.map(f => ({ ...f }))
    localStorage.removeItem(STORAGE_KEY)
}

const exportModel = () => {
    const blob = new Blob([JSON.stringify(modelFactors.value, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `aq_model_${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
}

const importModel = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result)
            if (Array.isArray(data)) {
                modelFactors.value = data
                saveModel()
            }
        } catch { /* ignore */ }
    }
    reader.readAsText(file)
}
</script>

<style scoped>
.aq-model {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0 0 4px; }
.aq-section-desc { font-size: 13px; color: rgba(255, 255, 255, 0.45); margin: 0 0 12px; }
.aq-model-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; flex: 1; min-height: 0; overflow-y: auto; }
.aq-model-editor h4, .aq-model-compare h4 { font-size: 13px; color: rgba(255, 255, 255, 0.65); margin: 0 0 16px; }
.aq-factor { background: rgba(0, 0, 0, 0.15); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 6px; padding: 8px; margin-bottom: 6px; }
.aq-factor-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.aq-factor-name { font-size: 13px; color: rgba(255, 255, 255, 0.85); font-weight: 500; }
.aq-factor-toggle { font-size: 12px; color: rgba(255, 255, 255, 0.55); display: flex; align-items: center; gap: 6px; cursor: pointer; }
.aq-factor-toggle input { accent-color: #52c41a; }
.aq-factor-controls { display: flex; flex-direction: column; gap: 8px; }
.aq-factor-row { display: flex; align-items: center; gap: 10px; }
.aq-factor-label { font-size: 12px; color: rgba(255, 255, 255, 0.45); min-width: 36px; }
.aq-slider { flex: 1; -webkit-appearance: none; height: 4px; background: rgba(255, 255, 255, 0.15); border-radius: 2px; }
.aq-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; background: #52c41a; border-radius: 50%; cursor: pointer; }
.aq-factor-val { font-size: 12px; color: #fff; font-family: var(--font-mono); min-width: 36px; text-align: right; }
.aq-factor-input { width: 80px; padding: 4px 8px; background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 4px; color: #fff; font-size: 12px; font-family: var(--font-mono); }
.aq-model-actions { display: flex; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
.aq-btn { padding: 8px 20px; border: none; border-radius: 4px; font-size: 13px; cursor: pointer; font-weight: 500; }
.aq-btn--green { background: #52c41a; color: #000; }
.aq-btn--default { background: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.85); border: 1px solid rgba(255, 255, 255, 0.2); }
.aq-btn--outline { background: transparent; color: rgba(255, 255, 255, 0.65); border: 1px solid rgba(255, 255, 255, 0.2); }
.aq-compare-table { display: flex; flex-direction: column; gap: 4px; }
.aq-compare-row { display: grid; grid-template-columns: 1fr 60px 60px; gap: 8px; padding: 8px 10px; font-size: 12px; border-radius: 4px; }
.aq-compare-header { color: rgba(255, 255, 255, 0.45); font-weight: 600; background: rgba(0, 0, 0, 0.2); }
.aq-compare-name { color: rgba(255, 255, 255, 0.75); }
.aq-compare-default { color: rgba(255, 255, 255, 0.45); font-family: var(--font-mono); text-align: center; }
.aq-compare-custom { color: #fff; font-family: var(--font-mono); text-align: center; }
.val-changed { color: #faad14; }
.aq-model-total { display: flex; justify-content: space-between; padding: 12px 10px; margin-top: 12px; background: rgba(0, 0, 0, 0.2); border-radius: 4px; font-size: 13px; color: #fff; font-weight: 600; }
.val-warn { color: #faad14; }
.aq-model-warn { font-size: 11px; color: #faad14; margin: 8px 0 0; }
</style>
