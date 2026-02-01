
<template>
  <div class="trader-dashboard">

    <!-- ★★★ 左侧侧边栏 ★★★ -->
    <div class="sidebar">
      <div class="brand">
        <div class="logo-box">⚡</div>
        <div class="brand-text">MOLICA <span class="version">PRO</span></div>
      </div>

      <div class="tab-container">
        <div class="tab-group">
          <div class="tab-item" :class="{ active: listTab === 'watchlist' }" @click="listTab = 'watchlist'">自选池</div>
          <div class="tab-item" :class="{ active: listTab === 'holdings' }" @click="listTab = 'holdings'">持仓</div>
        </div>
      </div>

      <div class="stock-list custom-scroll">
        <div v-if="(listTab === 'watchlist' ? watchlist : holdings).length === 0" class="empty-list">
          <div class="empty-icon">📂</div>
          暂无关注标的
        </div>

        <div v-for="(item, index) in (listTab === 'watchlist' ? watchlist : holdings)"
             :key="item.code" class="stock-item" :class="{ active: currentCode === item.code }" @click="switchStock(item.code)">

          <div class="item-main">
            <div class="item-top">
              <span class="item-name">{{ item.name }}</span>
              <span class="item-price" :class="getPriceColor(item.price, item.preClose)">
                {{ item.price ? Number(item.price).toFixed(2) : '--' }}
              </span>
            </div>

            <div class="item-bottom">
              <div class="code-tag-group">
                <span class="tag-market" :class="item.code.startsWith('6')?'sh':'sz'">{{item.code.startsWith('6')?'SH':'SZ'}}</span>
                <span class="item-code">{{ item.code }}</span>
              </div>
              <span class="item-rate" :class="getPriceColor(item.price, item.preClose)" v-if="item.price">
                {{ getRateDisplay(item.price, item.preClose) }}
              </span>
            </div>
          </div>

          <button class="btn-del" @click.stop="removeFromList(index, listTab)">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>
    </div>

    <!-- ★★★ 右侧：主工作台 ★★★ -->
    <div class="main-workspace">
      <!-- 顶部状态栏 -->
      <div class="top-bar">
        <div class="search-area">
          <div class="search-box">
            <span>🔍</span>
            <input v-model="searchInput" placeholder="输入代码" @keyup.enter="handleSearch" />
          </div>
          <div v-if="tempSearchStock" class="search-actions">
            <span class="found-name">{{ tempSearchStock.name }}</span>
            <button class="btn-add" @click="addToWatchlist">+ 自选</button>
          </div>
        </div>

        <div class="market-info">
           <div class="system-status" :class="{ 'online': isPolling }">
             <div class="pulse-dot"></div>
             <span>{{ isPolling ? 'L2 风控运行中' : '待机' }}</span>
           </div>

           <button class="btn-config" @click="showConfig = true" :class="{ 'key-active': apiKey }">
             {{ apiKey ? '🧠 DeepSeek 已连接' : '⚙️ 配置 AI Key' }}
           </button>

           <div class="price-display">
             <div class="main-price" :class="getPriceColor(lastPrice, preClosePrice)">
               {{ (lastPrice || 0).toFixed(2) }}
             </div>
             <div class="sub-price" :class="getPriceColor(lastPrice, preClosePrice)">
               {{ getRateDisplay(lastPrice, preClosePrice) }}
             </div>
           </div>
        </div>
      </div>

      <!-- 图表核心区 -->
      <div class="chart-section">
        <div class="chart-header-row">
           <div class="header-left-col">
             <div class="title-group">
               <h2 class="stock-title">{{ currentName }}</h2>
               <span class="stock-code">{{ currentCode }}</span>
               <span v-if="tradeSignal" class="signal-tag" :class="[tradeSignal.type, { 'flash-anim': tradeSignal.isQuant }]">
                 {{ tradeSignal.isQuant ? '⚡ ' : '' }}{{ tradeSignal.action }}
               </span>
             </div>

             <div class="monitor-bar" v-if="!isHistoryMode">
               <span class="monitor-item">High: <b class="red">{{ sessionHigh > -1 ? sessionHigh.toFixed(2) : '--' }}</b></span>
               <span class="monitor-item">Low: <b class="green">{{ sessionLow < 9999 ? sessionLow.toFixed(2) : '--' }}</b></span>
               <span class="monitor-item" v-if="techIndicators">RSI: {{ techIndicators.rsi }}</span>
             </div>
           </div>

           <div class="chart-tabs">
             <button :class="{ active: chartType === 'min' && !isHistoryMode }"
                     @click="changeChartType('min')">分时(T+0)</button>

             <div class="date-picker-wrapper" :class="{ active: isHistoryMode }" @click="triggerDatePicker">
                <span class="picker-text">{{ isHistoryMode ? selectedDate : '历史回溯' }}</span>
                <input ref="dateInputRef" type="date" v-model="selectedDate" @change="handleDateChange" class="hidden-date-input" :max="todayStr" />
             </div>

             <button :class="{ active: chartType === 'day' }"
                     @click="changeChartType('day')">日K(缩放)</button>
           </div>
        </div>

        <div class="chart-wrapper">
          <div v-if="loading" class="chart-loading">数据加载中...</div>
          <div v-if="noData" class="chart-loading">🚫 休市或无数据</div>
          <div ref="chartRef" class="echart-box"></div>
        </div>
      </div>

      <!-- 底部决策面板 -->
      <div class="ai-panel">
        <div class="ai-col score-col">
          <div class="panel-label">决策信号</div>
          <div v-if="analyzing && !tradeSignal" class="analyzing-text">计算中...</div>
          <div v-else class="signal-dashboard">
            <div class="signal-ring" :class="tradeSignal?.type || 'neutral'">
              <div class="signal-inner">
                <span class="sig-act">{{ tradeSignal?.action?.substring(0,2) || '--' }}</span>
                <span class="sig-conf">{{ tradeSignal?.confidence || 0 }}%</span>
              </div>
            </div>
            <div class="source-badge" :class="{ 'quant': tradeSignal?.isQuant }">
              {{ tradeSignal?.isQuant ? '量化引擎' : 'AI 模型' }}
            </div>
          </div>
        </div>

        <div class="ai-col logic-col custom-scroll">
          <div class="panel-header-row">
            <div class="panel-label">逻辑推演</div>
            <span class="timestamp" v-if="lastAIAnalysisTime">{{ formatTime(lastAIAnalysisTime) }} 更新</span>
          </div>
          <div v-if="tradeSignal && tradeSignal.reason" class="strategy-content">
             <div class="main-reason" :class="{ 'quant-reason': tradeSignal.isQuant }">
               {{ tradeSignal.reason }}
             </div>
             <div class="risk-grid">
               <div class="risk-item"><span class="lbl">止损线</span><span class="val">{{ tradeSignal.stopLoss || '--' }}</span></div>
               <div class="risk-item"><span class="lbl">止盈线</span><span class="val">{{ tradeSignal.takeProfit || '--' }}</span></div>
               <div class="risk-item"><span class="lbl">均价偏离</span><span class="val">{{ vwapBias }}%</span></div>
             </div>
          </div>
          <div v-else class="empty-text">等待数据输入...</div>
        </div>

        <div class="ai-col news-col custom-scroll">
          <div class="panel-label">情绪与题材</div>
          <div v-if="loadingNews" class="empty-text">舆情分析中...</div>
          <div v-else-if="realNewsContext.newsList.length > 0">
             <div class="sentiment-row">
                <div class="bar-bg"><div class="bar-fill" :style="{ width: realNewsContext.uiScore + '%', background: realNewsContext.color }"></div></div>
                <span :style="{ color: realNewsContext.color }">{{ realNewsContext.sentimentText }}</span>
             </div>
             <div class="concept-cloud"><span v-for="c in stockConcepts.slice(0,4)" :key="c" class="c-tag">{{c}}</span></div>
             <div v-for="(news, idx) in realNewsContext.newsList.slice(0, 2)" :key="idx" class="news-item"><a :href="news.url" target="_blank">{{ news.title }}</a></div>
          </div>
          <div v-else class="empty-text">暂无重大消息</div>
        </div>
      </div>
    </div>

    <!-- API 配置弹窗 -->
    <div v-if="showConfig" class="modal-overlay" @click.self="showConfig = false">
      <div class="modal-content">
        <h3>配置 DeepSeek API</h3>
        <p>启用 L3 级云端分析，结合 L2 本地风控。</p>
        <input type="password" v-model="tempKey" placeholder="sk-..." class="api-input" />
        <div class="modal-actions">
          <button @click="saveKey">保存</button>
          <button class="cancel" @click="showConfig = false">取消</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick, computed } from 'vue';
import * as echarts from 'echarts';
// 模拟 API 路径，请确保您有对应的服务文件或替换为真实请求
import { fetchDailyData, fetchMinData, fetchHistoryMinData, fetchStockName, fetchStockNews, fetchStockConcepts } from '@/services/stockApi';

// --- 状态变量 ---
const currentCode = ref('002131');
const currentName = ref('利欧股份');
const watchlist = ref([]);
const holdings = ref([]);
const listTab = ref('watchlist');
const searchInput = ref('');
const tempSearchStock = ref(null);
const loading = ref(false);
const loadingNews = ref(false);
const analyzing = ref(false);
const noData = ref(false);
const showConfig = ref(false);

// --- 图表变量 ---
const chartRef = ref(null);
let myChart = null; // Chart 实例
const chartType = ref('min');
const isHistoryMode = ref(false);
const selectedDate = ref('');
const todayStr = new Date().toISOString().split('T')[0];
const dateInputRef = ref(null);

const lastPrice = ref(0);
const preClosePrice = ref(0);
const vwapBias = ref('0.00');

// --- 智能引擎 ---
const apiKey = ref(localStorage.getItem('molica_deepseek_key') || '');
const tempKey = ref('');
const useDeepSeek = computed(() => !!apiKey.value);
const tradeSignal = ref(null);
const techIndicators = ref(null);
const realNewsContext = ref({ newsList: [], uiScore: 50, color: '#bbb', sentimentText: '-' });
const stockConcepts = ref([]);

const pollTimer = ref(null);
const isPageVisible = ref(true);
const isPolling = computed(() => !!pollTimer.value);
const lastAIAnalysisTime = ref(0);
const sessionHigh = ref(-Infinity);
const sessionLow = ref(Infinity);

// --- 工具函数 ---
const safeFixed = (v, d = 2) => (v === undefined || v === null || isNaN(v)) ? '0.00' : Number(v).toFixed(d);
const getPriceColor = (cur, pre) => !cur || !pre ? 'white' : (cur > pre ? 'red' : (cur < pre ? 'green' : 'white'));
const getRateDisplay = (cur, pre) => { if (!cur || !pre) return '0.00%'; const r = ((cur - pre) / pre) * 100; return (r > 0 ? '+' : '') + safeFixed(r) + '%'; };
const formatTime = (ts) => { const d = new Date(ts); return `${d.getHours()}:${d.getMinutes()<10?'0'+d.getMinutes():d.getMinutes()}`; };
const saveKey = () => { apiKey.value = tempKey.value; localStorage.setItem('molica_deepseek_key', tempKey.value); showConfig.value = false; runAnalysis(currentCode.value, currentName.value); };

// --- L2 本地量化风控 ---
const runLocalQuantLogic = (currPrice, avgPrice, preClose) => {
  if (currPrice > sessionHigh.value) sessionHigh.value = currPrice;
  if (currPrice < sessionLow.value) sessionLow.value = currPrice;
  const bias = avgPrice > 0 ? (currPrice - avgPrice) / avgPrice : 0;
  vwapBias.value = (bias * 100).toFixed(2);
  const gainRate = (currPrice - preClose) / preClose;

  if (gainRate > 0.02) {
    const drawDown = (sessionHigh.value - currPrice) / sessionHigh.value;
    if (drawDown > 0.015) return { triggered: true, action: '回撤止盈', type: 'sell', confidence: 99, reason: `[量化] 从高点 ${sessionHigh.value} 回撤 ${(drawDown*100).toFixed(1)}%`, stopLoss: (sessionHigh.value * 0.985).toFixed(2), takeProfit: '-' };
  }
  if (bias > 0.03) return { triggered: true, action: '乖离高抛', type: 'sell', confidence: 85, reason: `[量化] 偏离均价 ${(bias*100).toFixed(1)}% 超买`, stopLoss: currPrice.toFixed(2), takeProfit: avgPrice.toFixed(2) };
  if (bias < -0.04) return { triggered: true, action: '超跌博弈', type: 'buy', confidence: 80, reason: `[量化] 偏离均价 ${(Math.abs(bias)*100).toFixed(1)}% 超跌`, stopLoss: (currPrice * 0.98).toFixed(2), takeProfit: avgPrice.toFixed(2) };
  if (gainRate < -0.07 && currPrice <= sessionLow.value) return { triggered: true, action: '紧急止损', type: 'sell', confidence: 100, reason: `[量化] 跌幅超 7% 且创新低`, stopLoss: '-', takeProfit: '-' };
  return null;
};

// --- L3 AI 分析 ---
const analyzeWithDeepSeek = async (name, price, indicators, newsList) => {
  if (!apiKey.value) return null;
  const newsTitles = newsList.slice(0, 3).map(n => n.title).join('; ');
  const systemPrompt = `你是一个高频量化交易系统。请分析数据并输出JSON。
  要求：
  1. "action" 必须为简短的中文动词（2-4字），例如：买入、卖出、持有、观望、强力买入、获利了结。
  2. "type" 只能是：buy, sell, neutral (用于显示颜色)。
  3. "reason" 用中文简述理由。

  输出格式: { "action": "中文动作", "type": "buy/sell/neutral", "confidence": 0-100, "reason": "中文理由...", "stopLoss": "...", "takeProfit": "..." }`;
  const userContent = `标的:${name}, 现价:${price}, RSI:${indicators.rsi}, 新闻:${newsTitles}`;
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey.value}` },
      body: JSON.stringify({ model: 'deepseek-chat', messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userContent }], temperature: 0.1 })
    });
    const data = await res.json();
    return JSON.parse(data.choices[0].message.content.replace(/```json|```/g, '').trim());
  } catch (e) { return null; }
};

const calcIndicators = (klineData) => {
  if (!klineData || klineData.length < 20) return null;
  const closes = klineData.map(d => parseFloat(d[2]));
  let gains=0, losses=0;
  for(let i=1; i<=14; i++){ let diff=closes[closes.length-i]-closes[closes.length-i-1]; if(diff>=0)gains+=diff; else losses-=diff; }
  const rsi = 100 - (100/(1+(gains/losses)));
  return { rsi: rsi.toFixed(1), ma20: (closes.slice(-20).reduce((a,b)=>a+b,0)/20).toFixed(2) };
};

const fetchRealNewsData = async (code) => {
  loadingNews.value = true;
  try {
    const [news, concepts] = await Promise.all([fetchStockNews(code), fetchStockConcepts(code)]);
    stockConcepts.value = concepts;
    let score = 0;
    news.forEach(n => { if(/增长|利好|中标/.test(n.title)) score++; if(/亏损|调查|减持/.test(n.title)) score--; });
    const uiScore = Math.min(Math.max((score+2)/4*100, 10), 90);
    realNewsContext.value = { newsList: news, uiScore, color: score > 0 ? '#F44336' : (score < 0 ? '#00C853' : '#bbb'), sentimentText: score > 0 ? '偏多' : '偏空' };
    return news;
  } catch { return []; } finally { loadingNews.value = false; }
};

// --- 数据加载与图表逻辑 ---
const runAnalysis = async (code, name, silent = false) => {
  currentCode.value = code; currentName.value = name;
  if(!silent) {
    loading.value = true;
    analyzing.value = true;
    noData.value = false;
  }

  try {
    const newsList = await fetchRealNewsData(code);
    const klineData = await fetchDailyData(code);

    if(klineData && klineData.length > 0) {
      if(!silent) {
        lastPrice.value = parseFloat(klineData[klineData.length-1][2]);
        preClosePrice.value = parseFloat(klineData[klineData.length-1][1]);
      }
      const inds = calcIndicators(klineData);
      techIndicators.value = inds;

      if (useDeepSeek.value && (!silent || Date.now() - lastAIAnalysisTime.value > 600000)) {
         const aiRes = await analyzeWithDeepSeek(name, lastPrice.value, inds, newsList);
         if(aiRes) {
           tradeSignal.value = { ...aiRes, isQuant: false };
           lastAIAnalysisTime.value = Date.now();
         }
      } else if (!useDeepSeek.value) {
         tradeSignal.value = { action: '观望', type: 'neutral', confidence: 50, reason: '未配置 AI Key，仅展示数据', stopLoss: '-', takeProfit: '-' };
      }
    }

    if(!silent) analyzing.value = false;

    if (chartType.value === 'day') {
      // 切换到日K模式前，如果有旧的图表且无数据，可能已销毁，这里需要重新初始化
      if(!myChart && !noData.value) { myChart = echarts.init(chartRef.value); }
      if(klineData) {
        // 如果之前销毁了，重建
        if(!myChart) myChart = echarts.init(chartRef.value);
        renderKLineChart(klineData);
      }
    } else {
      const func = isHistoryMode.value ? fetchHistoryMinData : fetchMinData;
      const arg = isHistoryMode.value ? selectedDate.value.replace(/-/g,'') : code;
      const res = await func(code, arg);
      const minData = res.data || [];
      const pClose = res.prePrice;

      if (!isHistoryMode.value && minData.length > 0) {
        lastPrice.value = parseFloat(minData[minData.length-1].price);
        preClosePrice.value = pClose;
      }

      // ★★★★★ 修复：当无数据时，直接销毁实例，彻底杜绝 "hoverState" 报错 ★★★★★
      if (!minData || minData.length === 0) {
        noData.value = true;
        if (myChart) {
          myChart.dispose(); // 销毁：移除所有事件监听和DOM绑定
          myChart = null;    // 置空引用
        }
      } else {
        noData.value = false;
        // 有数据时，如果实例被销毁了，需要重新初始化
        if (!myChart) {
          await nextTick(); // 确保 DOM 存在
          myChart = echarts.init(chartRef.value);
          window.addEventListener('resize', ()=>myChart?.resize());
        }
        renderMinChart(minData, pClose);
      }
      // ★★★★★ 修复结束 ★★★★★
    }
  } catch(e) { console.error(e); } finally { loading.value = false; }
};

const isTradingTime = () => {
  const now = new Date();
  const m = now.getHours() * 60 + now.getMinutes();
  return (m >= 555 && m <= 690) || (m >= 780 && m <= 900);
};

const startPolling = () => {
  stopPolling();
  sessionHigh.value = -Infinity;
  sessionLow.value = Infinity;
  if (isHistoryMode.value) return;

  pollTimer.value = setInterval(async () => {
    if (!isPageVisible.value || !isTradingTime() || chartType.value !== 'min') return;
    try {
      const { data: minData, prePrice } = await fetchMinData(currentCode.value);
      if (minData && minData.length > 0) {
        // 如果之前无数据导致实例销毁，轮询到数据时需要重建
        if (!myChart) {
            noData.value = false;
            myChart = echarts.init(chartRef.value);
        }
        renderMinChart(minData, prePrice);
        const latest = minData[minData.length - 1];
        const curPrice = parseFloat(latest.price);
        lastPrice.value = curPrice;
        const quantRes = runLocalQuantLogic(curPrice, parseFloat(latest.avg), prePrice);
        if (quantRes && quantRes.triggered) tradeSignal.value = { ...quantRes, isQuant: true };
        const now = Date.now();
        if (useDeepSeek.value && (now - lastAIAnalysisTime.value > 600000)) runAnalysis(currentCode.value, currentName.value, true);
      }
    } catch(e){}
  }, 3000);
};

const stopPolling = () => { if(pollTimer.value) { clearInterval(pollTimer.value); pollTimer.value = null; } };

onMounted(async () => {
  try { const w = localStorage.getItem('molica_watchlist'); if(w) watchlist.value = JSON.parse(w); } catch{}
  await nextTick();
  // 初始不急着 init，等数据来了再 init，或者这里 init 后在无数据时 dispose
  myChart = echarts.init(chartRef.value);
  window.addEventListener('resize', ()=>myChart?.resize());
  document.addEventListener('visibilitychange', () => { isPageVisible.value = !document.hidden; if(isPageVisible.value) runAnalysis(currentCode.value, currentName.value, true); });
  await runAnalysis(currentCode.value, currentName.value);
  startPolling();
});

onUnmounted(() => { stopPolling(); myChart?.dispose(); myChart = null; });
// 切换图表类型时，不需要手动 clear，交给 runAnalysis 的逻辑去处理 dispose 或 render
watch(chartType, (n) => {
  if(n === 'min' && !isHistoryMode.value) startPolling(); else stopPolling();
});
watch(isHistoryMode, (v) => {
  if(v) stopPolling(); else if(chartType.value==='min') startPolling();
});

const switchStock = (code) => {
  const item = [...watchlist.value, ...holdings.value].find(i=>i.code===code);
  changeChartType('min');
  runAnalysis(code, item?.name || code);
};
const handleSearch = async () => {
  if(!searchInput.value) return; loading.value = true;
  try { const name = await fetchStockName(searchInput.value); tempSearchStock.value = { code: searchInput.value, name, price: 0 }; switchStock(searchInput.value); } catch { alert('未找到'); } finally { loading.value = false; }
};
const addToWatchlist = () => { if(tempSearchStock.value && !watchlist.value.find(i=>i.code===tempSearchStock.value.code)) { watchlist.value.push(tempSearchStock.value); localStorage.setItem('molica_watchlist', JSON.stringify(watchlist.value)); tempSearchStock.value = null; searchInput.value = ''; } };
const removeFromList = (i) => { watchlist.value.splice(i, 1); localStorage.setItem('molica_watchlist', JSON.stringify(watchlist.value)); };
const triggerDatePicker = () => dateInputRef.value?.showPicker();
const handleDateChange = () => {
  if(selectedDate.value) {
    chartType.value = 'min';
    isHistoryMode.value = true;
    runAnalysis(currentCode.value, currentName.value);
  }
};
const changeChartType = (t) => {
  selectedDate.value = '';
  isHistoryMode.value = false;
  chartType.value = t;
  runAnalysis(currentCode.value, currentName.value);
};

// --- ECharts 渲染 ---
const renderMinChart = (data, preClose) => {
  if(!myChart || !data || data.length === 0) return;

  const times = data.map(i=>i.time);
  const prices = data.map(i=>Number(i.price));
  const avgs = data.map(i=>Number(i.avg));
  const vols = data.map((i, idx) => ({
    value: Number(i.vol),
    itemStyle: { color: (idx > 0 && Number(i.price) >= Number(data[idx-1].price)) ? '#F44336' : '#00C853' }
  }));
  const range = Math.max(Math.abs(Math.max(...prices)-preClose), Math.abs(Math.min(...prices)-preClose), preClose*0.01) * 1.1;

  myChart.setOption({
    backgroundColor: '#000',
    animation: false,
    tooltip: {
      show: true,
      trigger: 'axis',
      axisPointer: { type: 'line', lineStyle: { color: '#666', type: 'dashed' } },
      confine: true,
      backgroundColor: 'rgba(50,50,50,0.9)',
      borderColor: '#333',
      textStyle: { color: '#eee' },
      // ★★★ Tooltip 格式化：强制两位小数 ★★★
      formatter: function(params) {
        let res = params[0].name + '<br/>'; // 时间
        params.forEach(item => {
          let val = item.value;
          // 如果是数字且不是成交量（简单判断：均价和价格通常有小数，成交量通常较大且整数）
          // 这里通过 seriesName 判断更严谨
          if (item.seriesName === '成交量') {
            val = Math.floor(val);
          } else {
            val = Number(val).toFixed(2); // 强制2位小数
          }
          // 手动构建圆点
          const marker = item.marker ? item.marker : `<span style="display:inline-block;margin-right:4px;border-radius:10px;width:10px;height:10px;background-color:${item.color};"></span>`;
          res += `${marker}${item.seriesName}: <b>${val}</b><br/>`;
        });
        return res;
      }
    },
    axisPointer: { show: true, link: [{ xAxisIndex: [0, 1] }] },
    grid: [{ top: '5%', height: '60%', left: 50, right: 50 }, { top: '70%', height: '20%', left: 50, right: 50 }],
    xAxis: [
      { type: 'category', data: times, gridIndex: 0, axisLabel: { interval: 29 }, splitLine: { show: false }, axisPointer: { show: true } },
      { type: 'category', data: times, gridIndex: 1, axisLabel: { show: false }, splitLine: { show: false }, axisPointer: { type: 'shadow', label: { show: false } } }
    ],
    yAxis: [
      {
        show: true, scale: true, min: preClose-range, max: preClose+range, interval: range, gridIndex: 0,
        splitLine: { show: true, lineStyle: { color: '#222' } },
        // ★★★ Y轴格式化：强制两位小数 ★★★
        axisLabel: {
          formatter: (value) => value.toFixed(2),
          color: v=>v>preClose?'#F44336':'#00C853'
        }
      },
      { show: true, scale: true, gridIndex: 1, splitNumber: 2, axisLabel: { show: false }, splitLine: { show: false } }
    ],
    series: [
      { name: '价格', type: 'line', data: prices, xAxisIndex: 0, yAxisIndex: 0, lineStyle: { width: 1, color: '#fff' }, areaStyle: { color: new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color:'rgba(255,255,255,0.2)'},{offset:1,color:'rgba(0,0,0,0)'}]) }, markLine: { data: [{ yAxis: preClose }], symbol: 'none', lineStyle: { type: 'dashed', color: '#666' } } },
      { name: '均价', type: 'line', data: avgs, xAxisIndex: 0, yAxisIndex: 0, lineStyle: { width: 1, color: '#FFEB3B', type: 'dashed' }, symbol: 'none' },
      { name: '成交量', type: 'bar', data: vols, xAxisIndex: 1, yAxisIndex: 1 }
    ]
  }, true);
};

const renderKLineChart = (data) => {
  if(!myChart) return;
  const dates = data.map(i=>i[0]);
  const vals = data.map(i=>[parseFloat(i[1]), parseFloat(i[2]), parseFloat(i[4]), parseFloat(i[3])]);
  const vols = data.map(i => ({ value: parseFloat(i[5]), itemStyle: { color: parseFloat(i[2]) >= parseFloat(i[1]) ? '#F44336' : '#00C853' } }));
  myChart.setOption({
    backgroundColor: '#000',
    animation: false,
    tooltip: {
      show: true, trigger: 'axis',
      axisPointer: { type: 'line', lineStyle: { color: '#666', type: 'dashed' } },
      confine: true, backgroundColor: 'rgba(50,50,50,0.9)', borderColor: '#333', textStyle: { color: '#eee' },
      formatter: function(params) {
        let res = params[0].name + '<br/>';
        params.forEach(item => {
           let val = item.value;
           if(Array.isArray(val)) {
             // K线数据 [open, close, low, high]
             res += `开:${Number(val[1]).toFixed(2)} 收:${Number(val[2]).toFixed(2)}<br/>低:${Number(val[3]).toFixed(2)} 高:${Number(val[4]).toFixed(2)}<br/>`;
           } else {
             res += `${item.seriesName}: ${Math.floor(val)}<br/>`;
           }
        });
        return res;
      }
    },
    axisPointer: { show: true, link: [{ xAxisIndex: [0, 1] }] },
    grid: [{ left: 50, right: 50, top: 20, height: '55%' }, { left: 50, right: 50, top: '65%', height: '15%' }],
    xAxis: [
      { type: 'category', data: dates, scale: true, boundaryGap: false, axisLine: { onZero: false }, splitLine: { show: false }, gridIndex: 0, axisPointer: { show: true } },
      { type: 'category', data: dates, gridIndex: 1, axisLabel: { show: false }, axisPointer: { type: 'shadow', label: { show: false } } }
    ],
    yAxis: [
      { show: true, scale: true, splitLine: { lineStyle: { color: '#222' } }, gridIndex: 0, axisLabel: { formatter: (v)=>v.toFixed(2) } },
      { show: true, scale: true, gridIndex: 1, splitNumber: 3, axisLabel: { show: false }, splitLine: { show: false } }
    ],
    dataZoom: [{ type: 'inside', xAxisIndex: [0, 1], start: 50, end: 100 }, { type: 'slider', xAxisIndex: [0, 1], start: 50, end: 100, bottom: 0, height: 20, borderColor: '#333', fillerColor: 'rgba(255,255,255,0.1)', textStyle: { color: '#888' } }],
    series: [{ name: '日K', type: 'candlestick', data: vals, itemStyle: { color: '#F44336', color0: '#00C853', borderColor: '#F44336', borderColor0: '#00C853' }, xAxisIndex: 0, yAxisIndex: 0 }, { name: '成交量', type: 'bar', data: vols, xAxisIndex: 1, yAxisIndex: 1 }]
  }, true);
};
</script>

<style scoped>
/* 样式保持不变 */
.trader-dashboard { display: flex; width: 100vw; height: 100vh; background: #000; color: #ccc; font-family: -apple-system, sans-serif; overflow: hidden; }

/* --- 侧边栏样式 --- */
.sidebar {
  width: 240px;
  background: #121212;
  border-right: 1px solid #1f1f1f;
  display: flex;
  flex-direction: column;
  user-select: none;
}
.brand {
  height: 50px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid #1f1f1f;
  background: #161616;
}
.logo-box {
  width: 24px; height: 24px;
  background: linear-gradient(135deg, #F44336, #D32F2F);
  color: #fff;
  border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px;
  box-shadow: 0 2px 8px rgba(244, 67, 54, 0.3);
}
.brand-text { font-size: 14px; font-weight: 700; color: #e0e0e0; letter-spacing: 0.5px; }
.version { font-size: 9px; background: #333; padding: 1px 4px; border-radius: 3px; color: #888; margin-left: 4px; font-weight: normal; }

.tab-container { padding: 12px 12px 0 12px; background: #121212; }
.tab-group { display: flex; background: #1e1e1e; border-radius: 6px; padding: 3px; border: 1px solid #2a2a2a; }
.tab-item { flex: 1; text-align: center; padding: 6px 0; font-size: 12px; cursor: pointer; color: #666; border-radius: 4px; transition: all 0.2s ease; }
.tab-item:hover { color: #999; }
.tab-item.active { color: #fff; background: #333; font-weight: 600; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }

.stock-list { flex: 1; overflow-y: auto; padding-top: 8px; }
.stock-item { position: relative; padding: 10px 16px; cursor: pointer; border-bottom: 1px solid #1a1a1a; transition: background 0.2s; }
.stock-item:hover { background: #1a1a1a; }
.stock-item.active { background: #1e1e1e; border-right: 3px solid #F44336; }

.item-main { display: flex; flex-direction: column; gap: 4px; }
.item-top { display: flex; justify-content: space-between; align-items: center; }
.item-bottom { display: flex; justify-content: space-between; align-items: center; }

.item-name { color: #eee; font-size: 14px; font-weight: 500; }
.item-price { font-family: 'Roboto Mono', monospace; font-size: 14px; font-weight: bold; }
.code-tag-group { display: flex; align-items: center; gap: 6px; }
.item-code { color: #555; font-size: 11px; font-family: 'Roboto Mono', monospace; }
.item-rate { font-size: 11px; font-family: 'Roboto Mono', monospace; opacity: 0.8; }

.tag-market { font-size: 9px; padding: 0 3px; border-radius: 2px; line-height: 1.4; font-weight: 700; transform: scale(0.9); transform-origin: left center; }
.tag-market.sh { color: #7986cb; border: 1px solid rgba(121, 134, 203, 0.3); background: rgba(26, 35, 126, 0.2); }
.tag-market.sz { color: #ffb74d; border: 1px solid rgba(255, 183, 77, 0.3); background: rgba(230, 81, 0, 0.2); }

.btn-del { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); border: none; background: #2a2a2a; color: #888; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; opacity: 0; transition: all 0.2s; pointer-events: none; }
.btn-del:hover { background: #d32f2f; color: #fff; }
.stock-item:hover .btn-del { opacity: 1; pointer-events: auto; }

.empty-list { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 200px; color: #444; font-size: 12px; }
.empty-icon { font-size: 24px; margin-bottom: 8px; opacity: 0.5; }

/* --- 主界面样式 --- */
.main-workspace { flex: 1; display: flex; flex-direction: column; background: #000; }
.top-bar { height: 50px; border-bottom: 1px solid #222; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; background: #0a0a0a; }
.search-box { display: flex; align-items: center; background: #1a1a1a; padding: 4px 10px; border-radius: 4px; border: 1px solid #333; }
.search-box input { background: transparent; border: none; color: #fff; outline: none; margin-left: 8px; font-size: 13px; width: 120px; }
.found-name { font-size: 12px; margin: 0 10px; color: #fff; }
.btn-add { font-size: 12px; background: #333; border: none; color: #ccc; padding: 2px 8px; cursor: pointer; border-radius: 2px; }
.market-info { display: flex; align-items: center; gap: 20px; }
.system-status { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #555; background: #111; padding: 4px 8px; border-radius: 10px; border: 1px solid #222; }
.pulse-dot { width: 6px; height: 6px; background: #444; border-radius: 50%; }
.system-status.online { color: #00C853; border-color: #004d40; }
.system-status.online .pulse-dot { background: #00C853; box-shadow: 0 0 5px #00C853; animation: pulse 1s infinite; }
@keyframes pulse { 0% { opacity: 0.5; } 50% { opacity: 1; } 100% { opacity: 0.5; } }
.btn-config { background: transparent; border: 1px solid #333; color: #666; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; transition: 0.2s; }
.btn-config.key-active { color: #64b5f6; border-color: #1565c0; }
.price-display { text-align: right; }
.main-price { font-size: 18px; font-weight: bold; font-family: 'Roboto Mono', monospace; }
.sub-price { font-size: 12px; }
.chart-section { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.chart-header-row { display: flex; justify-content: space-between; padding: 10px 20px; background: #0a0a0a; border-bottom: 1px solid #1a1a1a; }
.title-group { display: flex; align-items: baseline; gap: 10px; }
.stock-title { margin: 0; font-size: 18px; color: #eee; }
.stock-code { color: #666; font-size: 14px; }
.signal-tag { padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; color: #000; text-transform: uppercase; }
.signal-tag.buy { background: #F44336; color: #fff; }
.signal-tag.sell { background: #00C853; color: #fff; }
.signal-tag.neutral { background: #444; color: #ccc; }
.signal-tag.flash-anim { animation: flash 1s infinite; }
@keyframes flash { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
.monitor-bar { margin-top: 5px; font-size: 11px; color: #666; display: flex; gap: 10px; }
.monitor-item b { font-family: monospace; }
.red { color: #F44336; } .green { color: #00C853; }
.chart-tabs { display: flex; gap: 2px; background: #222; padding: 2px; border-radius: 4px; }
.chart-tabs button, .date-picker-wrapper { background: #0a0a0a; border: none; color: #888; padding: 4px 12px; cursor: pointer; font-size: 12px; position: relative; }
.date-picker-wrapper { display: flex; align-items: center; justify-content: center; }
.chart-tabs .active { background: #333; color: #fff; font-weight: bold; }
.hidden-date-input { position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }

.chart-wrapper { flex: 1; position: relative; background: #000; }
.chart-loading { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); color: #444; }
.echart-box { width: 100%; height: 100%; }
.ai-panel { height: 180px; display: flex; border-top: 1px solid #222; background: #0a0a0a; }
.ai-col { padding: 15px; border-right: 1px solid #1a1a1a; flex: 1; display: flex; flex-direction: column; }
.score-col { max-width: 140px; align-items: center; text-align: center; }
.panel-label { font-size: 10px; color: #555; text-transform: uppercase; margin-bottom: 8px; font-weight: bold; }
.signal-dashboard { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.signal-ring { width: 60px; height: 60px; border-radius: 50%; border: 4px solid #333; display: flex; align-items: center; justify-content: center; background: #111; }
.signal-ring.buy { border-color: #F44336; box-shadow: 0 0 15px rgba(244,67,54,0.2); }
.signal-ring.sell { border-color: #00C853; box-shadow: 0 0 15px rgba(0,200,83,0.2); }
.signal-inner { display: flex; flex-direction: column; line-height: 1; }
.sig-act { font-size: 14px; font-weight: bold; color: #fff; }
.sig-conf { font-size: 10px; color: #888; margin-top: 2px; }
.source-badge { font-size: 9px; padding: 2px 4px; background: #222; color: #666; border-radius: 2px; }
.source-badge.quant { background: #311b92; color: #b39ddb; border: 1px solid #4527a0; }
.logic-col { flex: 1.5; }
.panel-header-row { display: flex; justify-content: space-between; }
.timestamp { font-size: 10px; color: #444; }
.strategy-content { display: flex; flex-direction: column; gap: 10px; height: 100%; }
.main-reason { font-size: 13px; line-height: 1.4; color: #ddd; }
.main-reason.quant-reason { color: #ffe082; text-shadow: 0 0 2px #ff6f00; }
.risk-grid { display: flex; gap: 10px; margin-top: auto; }
.risk-item { background: #161616; padding: 6px 10px; border-radius: 4px; border: 1px solid #222; flex: 1; display: flex; flex-direction: column; }
.risk-item .lbl { font-size: 9px; color: #666; margin-bottom: 2px; }
.risk-item .val { font-size: 13px; color: #fff; font-family: monospace; font-weight: bold; }
.news-col { flex: 1; }
.sentiment-row { display: flex; align-items: center; gap: 8px; font-size: 11px; margin-bottom: 8px; }
.bar-bg { flex: 1; height: 4px; background: #222; border-radius: 2px; overflow: hidden; }
.bar-fill { height: 100%; transition: width 0.5s; }
.concept-cloud { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
.c-tag { font-size: 9px; padding: 2px 4px; background: #1a1a1a; color: #29b6f6; border-radius: 2px; }
.news-item { font-size: 12px; margin-bottom: 4px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.news-item a { color: #888; text-decoration: none; }
.news-item a:hover { color: #ccc; }
.modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 100; display: flex; justify-content: center; align-items: center; }
.modal-content { background: #1a1a1a; padding: 20px; width: 300px; border-radius: 8px; border: 1px solid #333; }
.modal-content h3 { margin: 0 0 10px 0; color: #fff; font-size: 16px; }
.modal-content p { font-size: 12px; color: #888; margin-bottom: 15px; }
.api-input { width: 100%; background: #000; border: 1px solid #333; color: #fff; padding: 8px; margin-bottom: 15px; border-radius: 4px; }
.modal-actions { display: flex; gap: 10px; }
.modal-actions button { flex: 1; padding: 6px; cursor: pointer; border: none; border-radius: 4px; font-size: 12px; font-weight: bold; }
.modal-actions button:first-child { background: #2196F3; color: #fff; }
.modal-actions .cancel { background: #333; color: #ccc; }
.custom-scroll { overflow-y: auto; }
.custom-scroll::-webkit-scrollbar { width: 4px; }
.custom-scroll::-webkit-scrollbar-thumb { background: #333; border-radius: 2px; }
</style>
