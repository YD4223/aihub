import type { Metadata } from 'next'
import './globals.css'
import BackToTop from '@/components/BackToTop'
import { ExpToastProvider } from '@/components/ExpToast'

export const metadata: Metadata = {
  title: 'AI Hub - 全球AI工具聚合平台',
  description: 'AI Hub收录海量AI工具、开源项目和最新AI资讯，涵盖聊天对话、图像生成、视频生成、代码助手等分类。每日更新，一站式发现全球AI工具。',
  keywords: 'AI工具, AI导航, 人工智能工具, AI工具导航站, 免费AI工具, AI集合, AI汇总',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180' },
    ],
  },
  manifest: '/site.webmanifest',
  openGraph: {
    title: 'AI Hub - 全球AI工具聚合平台',
    description: 'AI Hub收录1000+AI工具与最新AI资讯，涵盖聊天对话、图像生成、视频生成、代码助手等16个分类，每日更新，一站式发现全球AI工具。',
    type: 'website',
    locale: 'zh_CN',
  },
  robots: {
    index: true,
    follow: true,
  },
  other: {
    'language': 'zh-CN',
    'og:locale:alternate': 'en_US',
    'msthumbnail': 'https://ai999999.top/favicon-32x32.png',
    'yandex-verification': '197b4256a9dea8f9',
  },
}

// 尽早应用已保存的冬季主题（白昼/黑夜），避免刷新时先闪一下默认夜色
const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem('theme')==='light')document.documentElement.classList.add('light-mode');}catch(e){}})();`

// 带筛选参数的列表页在水合前先隐藏静态默认视图，避免先闪一下未筛选内容
// （仅对 /tools、/trending、/leaderboard、/opensource 生效；无参数访问不隐藏）
const INITIAL_QUERY_GUARD_SCRIPT = `(function(){try{var p=location.pathname,q=new URLSearchParams(location.search),h=false;if(p==='/tools'){var s=q.get('sort'),pg=parseInt(q.get('page')||'1',10);h=!!(q.get('category')||q.get('source')||q.get('search')||(s&&s!=='stars')||pg>1);}else if(p==='/trending'){h=!!q.get('tab')&&q.get('tab')!=='trending';}else if(p==='/leaderboard'){h=!!q.get('tab')&&q.get('tab')!=='shares';}else if(p==='/opensource'){h=!!(q.get('lang')||q.get('sort'));}if(h)document.documentElement.classList.add('has-query');}catch(e){}})();`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-cyber-background text-cyber-foreground font-mono relative transition-colors duration-300">
        <script dangerouslySetInnerHTML={{ __html: INITIAL_QUERY_GUARD_SCRIPT }} />
        {/* 冬季背景：环境光 + 渐隐霜线网格 + 雪点纹样 + 纯 CSS 飘雪（无 JS/图片，走合成层） */}
        <div className="fixed inset-0 seasonal-ambient pointer-events-none" aria-hidden="true" />
        <div className="fixed inset-0 grid-pattern grid-fade pointer-events-none" />
        <div className="fixed inset-0 circuit-pattern pointer-events-none opacity-60" />
        <div className="snow-field" aria-hidden="true" />
        
        {/* Main Content */}
        <div className="relative z-10">
          <ExpToastProvider>
            {children}
          </ExpToastProvider>
        </div>
        
        <BackToTop />

        {/* 百度统计 */}
        <script
          dangerouslySetInnerHTML={{
            __html: [
              'var _hmt = _hmt || [];',
              '(function() {',
              '  var hm = document.createElement("script");',
              '  hm.src = "https://hm.baidu.com/hm.js?c1237f3793cdd5e33b25d70dc0911c49";',
              '  var s = document.getElementsByTagName("script")[0]; ',
              '  s.parentNode.insertBefore(hm, s);',
              '})();'
            ].join('\n')
          }}
        />
        {/* Cloudflare Web Analytics */}
        <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "d65a7e9772b64b83b38a2cfbbab4dd19"}'></script>
      </body>
    </html>
  )
}
