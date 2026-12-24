/**
 * 全局中间件（免费防机器人 / 防爬 / 防刷第一层）
 * 功能1：拦截脚本/扫描器/无头浏览器等可疑 User-Agent
 * 功能2：按路由分桶限流（认证写接口、搜索、写操作、普通 API、页面）
 * 功能3：安全响应头兜底
 * 说明：真正的分布式防护建议配合 Cloudflare 免费 Bot Fight Mode + WAF 规则；本中间件在应用层兜底。
 */
import { NextRequest, NextResponse } from 'next/server'

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': 'https://ai999999.top',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

const WINDOW_MS = 60_000

const BAD_UA_RE = /curl|wget|python|aiohttp|httpx|scrapy|go-http-client|fasthttp|okhttp|java\/|libwww|httpclient|node-fetch|axios\/|undici|playwright|puppeteer|phantomjs|headlesschrome|selenium|webdriver|masscan|zgrab|nikto|sqlmap|nmap|postman|insomnia|httpie|apachebench|guzzle|libcurl|aria2|mechanize/i
const SEARCH_BOT_RE = /Googlebot|Bingbot|Baiduspider|YandexBot|DuckDuckBot|Slurp|Sogou|Exabot|Applebot|Bytespider/i
const SOCIAL_PREVIEW_RE = /facebookexternalhit|Twitterbot|TelegramBot|WhatsApp|Discordbot|Slackbot|LinkedInBot|Pinterestbot|redditbot/i

type Bucket = { count: number; expiresAt: number }
const buckets = new Map<string, Bucket>()

function hitLimit(key: string, limit: number, now: number): boolean {
  // 清理过期数据，避免 Map 无限增长
  if (buckets.size > 4000) {
    for (const [k, v] of buckets) {
      if (v.expiresAt < now) buckets.delete(k)
    }
    if (buckets.size > 8000) buckets.clear()
  }
  const record = buckets.get(key)
  if (!record || record.expiresAt < now) {
    buckets.set(key, { count: 1, expiresAt: now + WINDOW_MS })
    return false
  }
  record.count++
  return record.count > limit
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    '127.0.0.1'
  )
}

function block(status: number, error: string, extra: Record<string, string> = {}) {
  return new NextResponse(JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(status === 429 ? { 'Retry-After': '60' } : {}),
      ...SECURITY_HEADERS,
      ...extra,
    },
  })
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const ip = getClientIp(request)
  const userAgent = request.headers.get('user-agent') || ''
  const now = Date.now()
  const method = request.method.toUpperCase()

  const isBrowser = /Mozilla\/|Chrome\/|Safari\/|Firefox\/|Edg\/|OPR\//i.test(userAgent)
  const isSearchBot = SEARCH_BOT_RE.test(userAgent)
  const isSocialPreview = SOCIAL_PREVIEW_RE.test(userAgent)

  // === 1. 可疑 User-Agent / 脚本工具直接拦截（搜索引擎与社交预览除外） ===
  const isBadUa = !userAgent || userAgent.length < 10 || BAD_UA_RE.test(userAgent)
  if (isBadUa && !isSearchBot && !isSocialPreview) {
    console.warn(`⚠️ 拦截可疑请求: ${ip} - ${pathname} - UA: ${userAgent.substring(0, 60)}`)
    return block(403, '请求被拒绝')
  }

  // === 2. 页面级限流（防批量扒站） ===
  if (!pathname.startsWith('/api/')) {
    const pageLimit = isBrowser ? 240 : 60
    if (hitLimit(`page:${ip}`, pageLimit, now)) {
      console.warn(`⚠️ 页面限流: ${ip} - ${pathname}`)
      return block(429, '请求过于频繁，请稍后再试')
    }
    const response = NextResponse.next()
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(key, value)
    return response
  }

  // === 3. API：OPTIONS 预检直接放行 ===
  if (method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers: { ...CORS_HEADERS, ...SECURITY_HEADERS } })
  }

  // 非浏览器客户端（脚本/未知工具）阈值更低
  const isScriptClient = !isBrowser
  let bucketKey: string
  let limit: number

  if (method === 'POST' && pathname.startsWith('/api/auth/')) {
    // 登录 / 注册 / 发验证码：最严格
    bucketKey = `auth:${ip}`
    limit = isScriptClient ? 3 : 12
  } else if (pathname.startsWith('/api/search/external')) {
    // 全网搜索：每次会代理外部请求
    bucketKey = `extsearch:${ip}`
    limit = isScriptClient ? 5 : 30
  } else if (method !== 'GET' && method !== 'HEAD') {
    // 其它写操作（发帖 / 评论 / 提交工具 / 订阅 / 举报 / 浏览等）
    bucketKey = `write:${ip}`
    limit = isScriptClient ? 6 : 30
  } else {
    // 普通读接口
    bucketKey = `api:${ip}`
    limit = isScriptClient ? 10 : 60
  }

  if (hitLimit(bucketKey, limit, now)) {
    console.warn(`⚠️ API 限流(${bucketKey.split(':')[0]}): ${ip} - ${method} ${pathname}`)
    return block(429, '请求过于频繁，请稍后再试', CORS_HEADERS)
  }

  const response = NextResponse.next()
  for (const [key, value] of Object.entries({ ...CORS_HEADERS, ...SECURITY_HEADERS })) {
    response.headers.set(key, value)
  }
  return response
}

export const config = {
  // 覆盖全部页面与 API（排除静态资源，减少无谓调用）
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|eot|txt|xml)$).*)',
  ],
}
