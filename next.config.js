/** @type {import('next').NextConfig} */
const nextConfig = {
  // 站点不使用 next/image（外链图片直接 <img>），保持不优化即可。
  // Next 15 起 `images.domains` 已废弃，故不再配置。
  images: {
    unoptimized: true,
  },
  // 隐藏响应头指纹，少发一个头
  poweredByHeader: false,
  // 生产构建剥离调试日志（保留 error / warn 便于排障），减小客户端包体
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  // Render 免费实例（512MB）构建支持：低内存模式跳过构建期类型检查并限制并发（不影响 Vercel 构建）
  typescript: process.env.LOW_MEM_BUILD === '1' ? { ignoreBuildErrors: true } : undefined,
  // 客户端路由缓存：30 秒内前进/后退/重复进入直接复用已取数据，少打服务端（省函数执行）
  experimental: {
    ...(process.env.LOW_MEM_BUILD === '1' ? { cpus: 1 } : {}),
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  env: {
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Content Security Policy — 去掉了 'unsafe-eval'（生产不需要），加严 script 来源
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://static.cloudflareinsights.com https://hm.baidu.com", // unsafe-eval 已移除；Turnstile 验证脚本 + CF Insights / 百度统计
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' https://fonts.gstatic.com",
              "connect-src 'self' https: https://challenges.cloudflare.com",
              "frame-src https://challenges.cloudflare.com",                        // Cloudflare Turnstile 人机验证框
              "frame-ancestors 'none'",                 // 禁止 iframe 嵌套
              "base-uri 'self'",                         // 防止 base 标签劫持
              "form-action 'self'",                      // 限制表单提交目标
            ].join('; ')
          },
          // 禁止 MIME 类型嗅探
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          // 禁止页面被嵌入 iframe（防 clickjacking）
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          // 控制 Referrer 头 — 跨域只传 origin
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // 防止 HTTP 降级
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          // 禁用自动推测（减少 XSS 面）
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'off',
          },
          // 阻止 IE 兼容模式
          {
            key: 'X-XSS-Protection',
            value: '0',  // 禁用已废弃的 XSS 过滤器（现代浏览器用 CSP 替代）
          },
          // 限制浏览器 API 权限
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
        ]
      },
      // API 路由 — 通用头（不加 Cache-Control，让具体路由自行控制）
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: 'https://ai999999.top' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'",
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ]
      },
      // 管理后台 API — 不缓存
      {
        source: '/api/admin/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
        ]
      }
    ]
  },

  async redirects() {
    return [
      {
        source: '/category/:slug',
        destination: '/tools?category=:slug',
        permanent: true,
      },
    ]
  },
}

module.exports = nextConfig
