<template>
    <div class="aq-formula">
        <h3 class="aq-section-title">AI选股公式</h3>
        <p class="aq-section-desc">用自然语言描述选股条件，AI 生成结构化筛选公式</p>

        <div class="aq-formula-input-area">
            <textarea
                v-model="prompt"
                placeholder="例如：低估值高成长、量化资金撤退后反弹股、连续放量突破年线..."
                class="aq-formula-textarea"
                rows="3"
            ></textarea>
            <button class="aq-btn aq-btn--primary" @click="generateFormula" :disabled="generating || !prompt.trim()">
                {{ generating ? '生成中...' : '生成公式' }}
            </button>
        </div>

        <!-- 预设公式 -->
        <div class="aq-formula-presets">
            <span class="aq-formula-presets-label">快捷预设：</span>
            <button v-for="p in presets" :key="p" class="aq-preset-btn" @click="prompt = p">{{ p }}</button>
        </div>

        <!-- 生成结果 -->
        <div v-if="formulaResult" class="aq-formula-result">
            <h4>生成公式</h4>
            <p class="aq-formula-desc">{{ formulaResult.description }}</p>
            <div class="aq-formula-filters">
                <div v-for="(f, i) in formulaResult.filters" :key="i" class="aq-formula-filter">
                    <span class="aq-filter-field">{{ f.field }}</span>
                    <span class="aq-filter-op">{{ f.operator }}</span>
                    <span class="aq-filter-val">{{ f.value }}</span>
                </div>
            </div>
            <div class="aq-formula-actions">
                <button class="aq-btn aq-btn--green" @click="saveFormula">保存公式</button>
            </div>
        </div>

        <!-- 已保存公式 -->
        <div v-if="savedFormulas.length > 0" class="aq-formula-saved">
            <h4>已保存公式 ({{ savedFormulas.length }})</h4>
            <div v-for="(f, i) in savedFormulas" :key="i" class="aq-formula-saved-item">
                <span class="aq-formula-saved-name">{{ f.description || f.prompt }}</span>
                <button class="aq-btn aq-btn--small" @click="loadFormula(f)">加载</button>
                <button class="aq-btn aq-btn--small aq-btn--danger" @click="deleteFormula(i)">删除</button>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'

const STORAGE_KEY = 'molica_aq_formulas'
const API_KEY = process.env.VUE_APP_DEEPSEEK_API_KEY

const prompt = ref('')
const generating = ref(false)
const formulaResult = ref(null)
const savedFormulas = ref([])

const presets = ['低估值高成长', '量化资金撤退后反弹', '连续放量突破年线', '高换手率涨停板', '超跌反弹']

onMounted(() => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw) savedFormulas.value = JSON.parse(raw)
    } catch { /* ignore */ }
})

const generateFormula = async () => {
    if (!prompt.value.trim()) return
    generating.value = true
    formulaResult.value = null
    try {
        if (!API_KEY) {
            formulaResult.value = buildFallbackFormula(prompt.value)
            return
        }
        const response = await axios.post(
            'https://api.deepseek.com/chat/completions',
            {
                model: 'deepseek-chat',
                messages: [
                    { role: 'system', content: '你是一个股票量化分析专家。根据用户的选股描述，生成结构化的筛选公式。输出JSON格式：{ "filters": [{"field": "字段名", "operator": ">/</=/>=/<=/between", "value": "值"}], "sortBy": "排序字段", "description": "公式描述" }。字段可用：pe(市盈率), pb(市净率), turnover(换手率%), change(涨跌幅%), volume(成交量), amplitude(振幅%), marketCap(市值亿)。' },
                    { role: 'user', content: prompt.value },
                ],
                temperature: 0.3,
                response_format: { type: 'json_object' },
            },
            { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` } },
        )
        const content = response.data.choices[0].message.content
        formulaResult.value = JSON.parse(content.replace(/```json|```/g, '').trim())
    } catch (e) {
        formulaResult.value = buildFallbackFormula(prompt.value)
    } finally {
        generating.value = false
    }
}

const buildFallbackFormula = (text) => ({
    filters: [
        { field: 'turnover', operator: '>', value: '5%' },
        { field: 'change', operator: '>', value: '3%' },
    ],
    sortBy: 'turnover',
    description: `基于"${text}"的筛选公式（AI不可用，使用默认模板）`,
})

const saveFormula = () => {
    if (!formulaResult.value) return
    savedFormulas.value = [...savedFormulas.value, { ...formulaResult.value, prompt: prompt.value, savedAt: Date.now() }]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedFormulas.value))
}

const loadFormula = (f) => {
    prompt.value = f.prompt || ''
    formulaResult.value = f
}

const deleteFormula = (index) => {
    savedFormulas.value = savedFormulas.value.filter((_, i) => i !== index)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedFormulas.value))
}
</script>

<style scoped>
.aq-formula {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
}
.aq-section-title { font-size: 16px; font-weight: 600; color: #52c41a; margin: 0 0 4px; }
.aq-section-desc { font-size: 13px; color: rgba(255, 255, 255, 0.45); margin: 0 0 12px; }
.aq-formula-input-area { display: flex; gap: 12px; margin-bottom: 8px; align-items: flex-start; }
.aq-formula-textarea { flex: 1; padding: 10px 14px; background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 6px; color: #fff; font-size: 13px; resize: vertical; font-family: inherit; }
.aq-btn { padding: 8px 24px; border: none; border-radius: 4px; font-size: 13px; cursor: pointer; font-weight: 600; }
.aq-btn--primary { background: #1890ff; color: #fff; }
.aq-btn--primary:disabled { opacity: 0.5; }
.aq-btn--green { background: #52c41a; color: #000; }
.aq-btn--small { padding: 4px 12px; font-size: 12px; background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.75); border: 1px solid rgba(255, 255, 255, 0.15); }
.aq-btn--danger { color: #ff4d4f; border-color: rgba(255, 77, 79, 0.3); }
.aq-formula-presets { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; flex-shrink: 0; }
.aq-formula-presets-label { font-size: 12px; color: rgba(255, 255, 255, 0.45); }
.aq-preset-btn { padding: 4px 12px; background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; color: rgba(255, 255, 255, 0.65); font-size: 12px; cursor: pointer; }
.aq-preset-btn:hover { border-color: #52c41a; color: #52c41a; }
.aq-formula-result { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 14px; margin-bottom: 12px; }
.aq-formula-result h4 { font-size: 13px; color: rgba(255, 255, 255, 0.65); margin: 0 0 12px; }
.aq-formula-desc { font-size: 13px; color: rgba(255, 255, 255, 0.85); margin: 0 0 16px; }
.aq-formula-filters { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
.aq-formula-filter { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: rgba(0, 0, 0, 0.2); border-radius: 4px; font-size: 13px; }
.aq-filter-field { color: #52c41a; font-weight: 500; min-width: 80px; }
.aq-filter-op { color: rgba(255, 255, 255, 0.45); font-family: var(--font-mono); }
.aq-filter-val { color: #fff; font-family: var(--font-mono); }
.aq-formula-actions { display: flex; gap: 8px; }
.aq-formula-saved { margin-top: 24px; }
.aq-formula-saved h4 { font-size: 13px; color: rgba(255, 255, 255, 0.65); margin: 0 0 12px; }
.aq-formula-saved-item { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: rgba(0, 0, 0, 0.15); border-radius: 4px; margin-bottom: 8px; font-size: 12px; }
.aq-formula-saved-name { flex: 1; color: rgba(255, 255, 255, 0.75); }
</style>
