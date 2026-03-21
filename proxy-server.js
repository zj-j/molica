/**
 * 自动 Cookie 管理的新闻代理服务
 * 用途：转发财联社/雪球请求，自动获取和刷新 cookie
 * 启动：node proxy-server.js
 * 端口：3001
 */
const http = require('http')
const https = require('https')
const url = require('url')
const fs = require('fs')
const path = require('path')

const PORT = 3001
const CACHE_FILE = path.join(__dirname, '.cookie-cache.json')
const COOKIE_TTL = 24 * 60 * 60 * 1000 // 24 小时
const REFRESH_INTERVAL = 12 * 60 * 60 * 1000 // 12 小时自动刷新

let cookieCache = { xueqiu: null }
let puppeteer = null

// 路由配置
const ROUTES = {
  '/cls/telegraph': {
    target: 'https://www.cls.cn/nodeapi/telegraphList',
    defaultParams: { app: 'CailianpressWeb', os: 'web', rn: '20' },
    needsCookie: false,
    referer: 'https://www.cls.cn/',
  },
  '/xueqiu/news': {
    target: 'https://xueqiu.com/statuses/hot/listV2.json',
    defaultParams: { since_id: '-1', max_id: '-1', size: '15' },
    needsCookie: true,
    referer: 'https://xueqiu.com/',
  },
  '/xueqiu/hot': {
    target: 'https://stock.xueqiu.com/v5/stock/hot_stock/list.json',
    defaultParams: { size: '10', _type: '10', type: '10' },
    needsCookie: true,
    referer: 'https://xueqiu.com/',
  },
}

// 加载缓存的 cookie
function loadCookieCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'))
      const now = Date.now()

      if (data.xueqiu && data.xueqiu.updatedAt && (now - data.xueqiu.updatedAt < COOKIE_TTL)) {
        cookieCache.xueqiu = data.xueqiu.cookie
        console.log('✅ 从缓存加载雪球 cookie (有效期至', new Date(data.xueqiu.updatedAt + COOKIE_TTL).toLocaleString(), ')')
        return true
      }
    }
  } catch (e) {
    console.warn('⚠️  加载 cookie 缓存失败:', e.message)
  }
  return false
}

// 保存 cookie 到缓存
function saveCookieCache(cookie) {
  try {
    const data = {
      xueqiu: {
        cookie,
        updatedAt: Date.now()
      }
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2))
    console.log('💾 雪球 cookie 已缓存')
  } catch (e) {
    console.error('❌ 保存 cookie 缓存失败:', e.message)
  }
}

// 使用 puppeteer 获取雪球 cookie
async function fetchXueqiuCookie() {
  console.log('🚀 启动 puppeteer 获取雪球 cookie...')

  try {
    if (!puppeteer) {
      puppeteer = require('puppeteer')
    }

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    })

    const page = await browser.newPage()

    // 设置 User-Agent
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')

    // 访问雪球首页，等待 WAF JS 执行完毕
    await page.goto('https://xueqiu.com', {
      waitUntil: 'networkidle2',
      timeout: 30000
    })

    // 等待一下确保 cookie 设置完成
    await new Promise(r => setTimeout(r, 2000))

    // 获取所有 cookie
    const cookies = await page.cookies()
    await browser.close()

    // 提取关键 cookie 并拼接
    const cookieStr = cookies
      .filter(c => ['xq_a_token', 'xq_r_token', 'xq_id_token', 'u'].includes(c.name))
      .map(c => `${c.name}=${c.value}`)
      .join('; ')

    if (!cookieStr || !cookieStr.includes('xq_a_token')) {
      throw new Error('未能获取到有效的 xq_a_token')
    }

    cookieCache.xueqiu = cookieStr
    saveCookieCache(cookieStr)

    console.log('✅ 雪球 cookie 获取成功')
    return cookieStr

  } catch (e) {
    console.error('❌ 获取雪球 cookie 失败:', e.message)
    throw e
  }
}

// 初始化雪球 cookie
async function initXueqiuCookie() {
  const cached = loadCookieCache()
  if (!cached) {
    await fetchXueqiuCookie()
  }
}

// 定时刷新雪球 cookie
function startCookieRefresh() {
  setInterval(async () => {
    console.log('🔄 定时刷新雪球 cookie...')
    try {
      await fetchXueqiuCookie()
    } catch (e) {
      console.error('❌ 定时刷新失败:', e.message)
    }
  }, REFRESH_INTERVAL)
}

// HTTP 服务器
const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const parsed = url.parse(req.url, true)
  const pathname = parsed.pathname

  // 健康检查
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      status: 'ok',
      routes: Object.keys(ROUTES),
      xueqiuCookie: cookieCache.xueqiu ? 'cached' : 'none'
    }))
    return
  }

  const route = ROUTES[pathname]
  if (!route) {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'Route not found', available: Object.keys(ROUTES) }))
    return
  }

  // 合并参数
  const params = { ...route.defaultParams, ...parsed.query }
  const qs = new URLSearchParams(params).toString()
  const targetUrl = `${route.target}?${qs}`

  const targetParsed = url.parse(targetUrl)
  const options = {
    hostname: targetParsed.hostname,
    port: 443,
    path: targetParsed.path,
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Referer': route.referer,
    },
  }

  // 如果需要 cookie，添加雪球 cookie
  if (route.needsCookie && cookieCache.xueqiu) {
    options.headers['Cookie'] = cookieCache.xueqiu
  }

  const proxyReq = https.request(options, (proxyRes) => {
    // 如果返回 401/403，尝试刷新 cookie
    if (route.needsCookie && (proxyRes.statusCode === 401 || proxyRes.statusCode === 403)) {
      console.warn('⚠️  收到', proxyRes.statusCode, '响应，尝试刷新雪球 cookie...')

      fetchXueqiuCookie().then(() => {
        res.writeHead(503, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Cookie expired, refreshed. Please retry.' }))
      }).catch(e => {
        res.writeHead(502, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Failed to refresh cookie: ' + e.message }))
      })
      return
    }

    res.writeHead(proxyRes.statusCode, {
      'Content-Type': proxyRes.headers['content-type'] || 'application/json',
    })
    proxyRes.pipe(res)
  })

  proxyReq.on('error', (e) => {
    console.error(`[Proxy] ${pathname} error:`, e.message)
    res.writeHead(502, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: e.message }))
  })

  proxyReq.setTimeout(10000, () => {
    proxyReq.destroy()
    res.writeHead(504, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'Upstream timeout' }))
  })

  proxyReq.end()
})

// 启动服务
async function start() {
  console.log('\n🔧 初始化新闻代理服务...\n')

  try {
    await initXueqiuCookie()
  } catch (e) {
    console.error('❌ 初始化雪球 cookie 失败，服务将继续启动但雪球接口可能不可用')
  }

  server.listen(PORT, () => {
    console.log(`\n  🚀 新闻代理服务已启动: http://localhost:${PORT}`)
    console.log(`  📡 可用路由:`)
    Object.keys(ROUTES).forEach(r => {
      const needsCookie = ROUTES[r].needsCookie ? '🔐' : '🔓'
      console.log(`     ${needsCookie} GET ${r}`)
    })
    console.log(`\n  💡 财联社: 直接代理，无需 cookie`)
    console.log(`  💡 雪球: 自动获取和刷新 cookie`)
    console.log(`  💡 测试: curl http://localhost:${PORT}/health\n`)

    startCookieRefresh()
  })
}

start()
