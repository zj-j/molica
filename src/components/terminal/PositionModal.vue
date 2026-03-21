<script setup>
import { reactive, watch } from 'vue'

const props = defineProps({
    show: { type: Boolean, default: false },
    stock: { type: Object, default: null },
    existingHolding: { type: Object, default: null },
})

const emit = defineEmits(['close', 'save'])

const form = reactive({ cost: '', amount: '' })

watch(() => props.show, (v) => {
    if (v && props.stock) {
        form.cost = props.existingHolding ? props.existingHolding.cost : props.stock.price
        form.amount = props.existingHolding ? props.existingHolding.amount : 1000
    }
})

const handleSave = () => {
    emit('save', { code: props.stock.code, cost: form.cost, amount: form.amount })
}
</script>

<template>
    <div v-if="show" class="modal-overlay" @click.self="emit('close')">
        <div class="modal-content glass-effect">
            <div class="modal-header">
                <h2>持仓录入 (POSITION ENTRY)</h2>
                <button class="close-btn" @click="emit('close')" aria-label="关闭持仓录入">×</button>
            </div>
            <div class="form-content">
                <div class="form-item">
                    <label>股票名称</label>
                    <div class="static-val">{{ stock?.name }} ({{ stock?.code }})</div>
                </div>
                <div class="form-item">
                    <label for="pos-cost">成本均价 (Avg Cost)</label>
                    <input id="pos-cost" type="number" v-model="form.cost" placeholder="输入成本价" />
                </div>
                <div class="form-item">
                    <label for="pos-amount">持仓数量 (Amount)</label>
                    <input id="pos-amount" type="number" v-model="form.amount" placeholder="输入股数" />
                </div>
                <div class="form-actions">
                    <button class="cancel-btn" @click="emit('close')">取消</button>
                    <button class="save-btn" @click="handleSave">确认录入</button>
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
    width: 400px;
    max-width: 95vw;
    background: rgba(10, 12, 16, 0.95);
    border: 1px solid var(--accent, #00f3ff);
    box-shadow: 0 0 30px rgba(67, 214, 255, 0.2);
    animation: slideIn 0.2s ease-out;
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
}
.modal-header h2 { margin: 0; font-size: 16px; color: var(--text-1); letter-spacing: 2px; text-transform: uppercase; }
.close-btn {
    background: none; border: 1px solid transparent; color: var(--text-3);
    font-size: 24px; cursor: pointer; width: 32px; height: 32px;
    display: flex; align-items: center; justify-content: center; transition: all 0.2s;
}
.close-btn:hover { color: var(--danger); border-color: var(--danger); }
.form-content { padding: 30px; }
.form-item { margin-bottom: 20px; }
.form-item label { display: block; color: var(--accent); font-size: 12px; margin-bottom: 8px; text-transform: uppercase; }
.form-item input {
    width: 100%; background: rgba(0,0,0,0.5);
    border: 1px solid rgba(67,214,255,0.3); padding: 10px;
    color: var(--text-1); font-family: inherit; transition: all 0.3s; box-sizing: border-box;
}
.form-item input:focus { border-color: var(--accent); box-shadow: 0 0 10px rgba(67,214,255,0.2); outline: none; }
.static-val { color: var(--accent); font-weight: bold; font-size: 16px; }
.form-actions { margin-top: 20px; text-align: right; }
.cancel-btn { background: transparent; color: var(--text-3); border: 1px solid transparent; padding: 8px 16px; cursor: pointer; font-size: 12px; margin-right: 10px; }
.cancel-btn:hover { color: var(--text-1); }
.save-btn {
    background: rgba(67,214,255,0.2); color: var(--accent);
    border: 1px solid var(--accent); padding: 8px 24px;
    cursor: pointer; font-size: 12px; text-transform: uppercase; transition: all 0.2s;
}
.save-btn:hover { background: var(--accent); color: #000; box-shadow: 0 0 15px rgba(67,214,255,0.5); }
</style>
