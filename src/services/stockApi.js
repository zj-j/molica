// src/services/stockApi.js

const jsonp = (url) => {
  return new Promise((resolve, reject) => {
    const callbackName = 'jsonp_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    const script = document.createElement('script');
    const separator = url.includes('?') ? '&' : '?';
    script.src = `${url}${separator}cb=${callbackName}`;
    window[callbackName] = (data) => { cleanup(); resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error(`JSONP Error: ${url}`)); };
    const cleanup = () => {
      if (window[callbackName]) try { delete window[callbackName]; } catch(e) {}
      if (document.body.contains(script)) document.body.removeChild(script);
    };
    document.body.appendChild(script);
  });
};

export const getSecId = (code) => {
  if (!code) return '0.000001';
  const market = code.toString().startsWith('6') ? '1' : '0';
  return `${market}.${code}`;
};

export const fetchStockName = async (code) => {
  const prefix = code.startsWith('6') ? 'sh' : 'sz';
  const symbol = prefix + code;
  const url = `https://hq.sinajs.cn/list=${symbol}`;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = () => {
      const v = `hq_str_${symbol}`;
      if (window[v]) { const info = window[v].split(','); resolve(info.length > 1 ? info[0] : '未知'); }
      else { resolve('未知'); }
      document.body.removeChild(script);
    };
    script.onerror = () => { document.body.removeChild(script); resolve('加载失败'); };
    document.body.appendChild(script);
  });
};

export const fetchDailyData = async (code) => {
  const secId = getSecId(code);
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secId}&fields1=f1&fields2=f51,f52,f53,f54,f55,f56,f57&klt=101&fqt=1&end=20500101&lmt=300`;
  try {
    const res = await jsonp(url);
    if (res?.data?.klines) {
      return res.data.klines.map(item => {
        const arr = item.split(',');
        return [arr[0], parseFloat(arr[1]), parseFloat(arr[2]), parseFloat(arr[3]), parseFloat(arr[4]), parseFloat(arr[5])];
      });
    }
    return [];
  } catch (e) { return []; }
};

// 获取当天实时分时 (Trends)
export const fetchMinData = async (code) => {
  const secId = getSecId(code);
  // fields: f51(时间), f53(价格), f54(均价), f55(成交量)
  const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secId}&fields1=f1,f2,f3,f4&fields2=f51,f53,f54,f55&ndays=1`;
  try {
    const res = await jsonp(url);
    if (!res?.data?.trends) return { data: [], prePrice: 0 };
    const prePrice = res.data.prePrice;
    const minData = res.data.trends.map(item => {
      const arr = item.split(',');
      return { time: arr[0], price: parseFloat(arr[1]), avg: parseFloat(arr[2]), vol: parseFloat(arr[3]) };
    });
    return { data: minData, prePrice, isHistory: false };
  } catch (e) { return { data: [], prePrice: 0 }; }
};

// ★★★ 新增：获取指定日期的历史分时 (通过1分钟K线模拟) ★★★
export const fetchHistoryMinData = async (code, dateStr) => {
  // dateStr format: YYYYMMDD
  const secId = getSecId(code);
  // klt=1 (1分钟K线), beg=date, end=date
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secId}&fields1=f1&fields2=f51,f52,f53,f54,f55,f56,f57&klt=1&fqt=1&beg=${dateStr}&end=${dateStr}`;

  try {
    const res = await jsonp(url);
    if (!res?.data?.klines || res.data.klines.length === 0) return { data: [], prePrice: 0, isHistory: true };

    // 历史K线里没有直接的“昨收价”(PreClose)，我们需要取第一分钟的开盘价作为近似参考，
    // 或者更严谨的做法是取前一天的收盘价（这里简化处理，取当日均价或首笔价格作为参考轴）
    // KLine Item: [date time, open, close, high, low, vol, turnover]
    // 2023-10-20 09:31, ...

    const minData = res.data.klines.map(item => {
      const arr = item.split(',');
      const fullTime = arr[0]; // "2023-10-20 09:31"
      const time = fullTime.split(' ')[1];
      const close = parseFloat(arr[2]); // 收盘价作为分时价
      const vol = parseFloat(arr[5]);
      // 历史1分钟K线没有均价线数据，我们可以计算 VWAP，或者为了性能直接忽略均价线
      return { time: time, price: close, avg: null, vol: vol };
    });

    // 估算一个 PreClose 用于画图的中轴线
    const firstOpen = parseFloat(res.data.klines[0].split(',')[1]);

    return { data: minData, prePrice: firstOpen, isHistory: true };
  } catch (e) { return { data: [], prePrice: 0, isHistory: true }; }
};

export const fetchStockNews = async (code) => {
  const secId = getSecId(code);
  const url = `https://push2.eastmoney.com/api/qt/stock/getnews?secid=${secId}&lmt=10&klt=101&fqt=1`;
  try {
    const res = await jsonp(url);
    if (res?.data?.news) {
      return res.data.news.map(item => ({
        title: item.title,
        url: item.url || `https://wap.eastmoney.com/quote/stock/${secId}.html`,
        date: item.showTime,
        source: item.source || '东财',
        type: '个股'
      }));
    }
    return [];
  } catch (e) { return []; }
};

export const fetchStockConcepts = async (code) => {
  const secId = getSecId(code);
  const url = `https://push2.eastmoney.com/api/qt/slist/get?secid=${secId}&spt=1&fltt=2&fields=f14&fqt=1`;
  try {
    const res = await jsonp(url);
    if (res?.data?.diff) return res.data.diff.map(item => item.f14).slice(0, 8);
    return [];
  } catch (e) { return []; }
};
