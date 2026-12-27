import Link from 'next/link'
import { ArrowRight, Zap, Globe, MessageCircle, Heart, Terminal, Cpu, Radio, Snowflake } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ToolCard from '@/components/ToolCard'
import { getShareImages } from '@/lib/share-image'
import CategoryGridClient from './CategoryGridClient'
import TodayHot from '@/components/TodayHot'

// 全部分类的图标和颜色映射（用于首页探索AI工具区域）
const CATEGORY_ICONS: Record<string, string> = {
  chat: '💬', image: '🎨', video: '🎬', audio: '🎵',
  coding: '💻', writing: '✍️', search: '🔍', productivity: '📊',
  design: '🎯', knowledge: '📚', translate: '🌐', data: '📈',
  education: '🎓', healthcare: '🏥', finance: '💰', others: '📦',
}
const CATEGORY_COLORS: Record<string, string> = {
  chat: 'green', image: 'magenta', video: 'cyan', audio: 'yellow',
  coding: 'green', writing: 'magenta', search: 'cyan', productivity: 'yellow',
  design: 'magenta', knowledge: 'green', translate: 'cyan', data: 'yellow',
  education: 'green', healthcare: 'magenta', finance: 'yellow', others: 'gray',
}

// ISR: 每5分钟在后台重新生成一次静态页面
// 访客始终访问 CDN 上的静态 HTML，无需跑 Serverless 函数
// 排序代码在部署后最多5分钟自动生效，无需每次都查数据库
export const revalidate = 14400

export async function generateMetadata() {
  const [totalTools, totalOpensource] = await Promise.all([
    prisma.tool.count({ where: { isActive: true } }),
    prisma.tool.count({ where: { isActive: true, isOpenSource: true } }),
  ])
  return {
    title: `AI Hub - 全球AI工具聚合平台 | 发现${totalTools}+实用AI工具`,
    description: `AI Hub收录${totalTools}+个AI工具（含${totalOpensource}+开源），涵盖聊天对话、图像生成、视频生成、代码助手等16个分类。每日更新最新AI资讯和开源项目，一站式发现全球AI工具。`,
    openGraph: {
      title: `AI Hub - 全球AI工具聚合平台 | ${totalTools}+AI工具`,
      description: `AI Hub收录${totalTools}+个AI工具（含${totalOpensource}+开源），涵盖聊天对话、图像生成、视频生成、代码助手等16个分类，每日更新最新AI资讯和开源项目，一站式发现全球AI工具。`,
    },
  }
}

// 工具栏数据卡片（玻璃拟态 + 局部辉光）
function StatCard({ value, label, icon: Icon, color }: { value: string; label: string; icon: any; color: string }) {
  const toneMap: Record<string, { icon: string; halo: string }> = {
    green: { icon: 'text-neon-green border-neon-green/35 bg-neon-green/10', halo: 'from-neon-green/20' },
    cyan: { icon: 'text-neon-cyan border-neon-cyan/35 bg-neon-cyan/10', halo: 'from-neon-cyan/20' },
    magenta: { icon: 'text-neon-magenta border-neon-magenta/35 bg-neon-magenta/10', halo: 'from-neon-magenta/20' },
    yellow: { icon: 'text-neon-yellow border-neon-yellow/35 bg-neon-yellow/10', halo: 'from-neon-yellow/20' },
  }
  const tone = toneMap[color] || toneMap.green

  return (
    <div className="card-cyber group relative p-6">
      <div className={`pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-gradient-to-br ${tone.halo} to-transparent blur-2xl opacity-60 transition-opacity duration-500 group-hover:opacity-100`} />
      <div className="relative flex items-center gap-3 mb-2.5">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${tone.icon}`}>
          <Icon className="w-4 h-4" />
        </span>
        <span className="text-3xl font-orbitron font-black text-cyber-foreground tabular-nums tracking-tight">{value}</span>
      </div>
      <span className="relative text-xs text-cyber-muted-foreground font-mono uppercase tracking-[0.18em]">{label}</span>
    </div>
  )
}

// Category Card
export default async function HomePage() {
  // 获取推荐工具
  const featuredTools = await prisma.tool.findMany({
    where: { isFeatured: true, isActive: true },
    include: { category: true },
    orderBy: { stars: 'desc' },
    take: 4,
  })

  // 获取最新工具
  const latestTools = await prisma.tool.findMany({
    where: { isActive: true },
    include: { category: true },
    orderBy: { createdAt: 'desc' },
    take: 4,
  })

  // 统计数据 — 单次查询获取所有计数
  const counts = await prisma.$queryRawUnsafe<Array<any>>(`
    SELECT
      (SELECT COUNT(*) FROM tools WHERE "isActive" = true) as "totalTools",
      (SELECT COUNT(*) FROM tools WHERE "isActive" = true AND "isOpenSource" = true) as "totalOpensource",
      (SELECT COUNT(*) FROM categories) as "totalCategories"
  `)
  const totalTools = Number(counts[0]?.totalTools || 0)
  const totalOpensource = Number(counts[0]?.totalOpensource || 0)
  const totalCategories = Number(counts[0]?.totalCategories || 0)

  // 各分类工具数量
  const categoryCounts = await prisma.tool.groupBy({
    by: ['categoryId'],
    where: { isActive: true },
    _count: { id: true },
  })
  // 获取分类信息
  const categories = await prisma.category.findMany({
    select: { id: true, slug: true, name: true },
  })
  const categoryCountMap = Object.fromEntries(
    categoryCounts.map(c => [c.categoryId, c._count.id])
  )
  const getCategoryCount = (slug: string) => {
    const cat = categories.find(c => c.slug === slug)
    if (!cat) return 0
    return categoryCountMap[cat.id] || 0
  }

  // 获取热门话题标签（从最新分享中提取）
  const recentTags = await prisma.$queryRawUnsafe<Array<{ tags: string }>>(`
    SELECT tags FROM shares WHERE status = 'approved' AND tags IS NOT NULL AND tags != ''
    ORDER BY "createdAt" DESC LIMIT 20
  `)
  const tagCounts = new Map<string, number>()
  recentTags.forEach((row: any) => {
    if (row.tags) {
      row.tags.split(',').forEach((tag: string) => {
        const t = tag.trim()
        if (t) tagCounts.set(t, (tagCounts.get(t) || 0) + 1)
      })
    }
  })
  const hotTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)

  // 获取最新资讯
  const latestNews = await prisma.news.findMany({
    take: 3,
    orderBy: { publishedAt: 'desc' },
    select: {
      id: true,
      title: true,
      slug: true,
      summary: true,
      imageUrl: true,
      sourceName: true,
      publishedAt: true,
      createdAt: true,
    },
  })

  // 获取最新用户分享（首页只显示3条）
  const latestShares = await prisma.share.findMany({
    where: { status: 'approved' },
    include: {
      tool: { include: { category: true } },
      user: true,
      _count: { select: { comments: true } }
    },
    orderBy: { createdAt: 'desc' },
    take: 6,
  })

  // 准备分类卡片数据（按工具数量从多到少排序）
  const categoryCards = [
    ...categories
      .filter(c => c.slug !== 'others')
      .map(c => ({
        name: c.name,
        icon: (CATEGORY_ICONS as Record<string, string>)[c.slug] || '🤖',
        color: (CATEGORY_COLORS as Record<string, string>)[c.slug] || 'green',
        count: getCategoryCount(c.slug) as number,
        href: `/tools?category=${c.slug}`,
      }))
      .sort((a, b) => b.count - a.count),
    { name: '其他工具', icon: '📦', color: 'gray', count: getCategoryCount('others') as number, href: '/tools?category=others' },
    { name: '开源免费', icon: '🚀', color: 'green', count: totalOpensource as number, href: '/tools?source=opensource' },
    { name: '用户分享', icon: '🙋', color: 'magenta', count: latestShares.length, href: '/user-share' },
  ]

  return (
    <div className="min-h-screen">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* 极光氛围层（纯 CSS 光晕缓慢漂移） */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="aurora-blob aurora-mint" />
          <div className="aurora-blob aurora-sky" />
          <div className="aurora-blob aurora-rose" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-cyber-background/15 to-cyber-background" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 relative">
          <div className="text-center max-w-4xl mx-auto">
            {/* 玻璃雪花徽章 */}
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-neon-cyan/30 bg-cyber-card/50 backdrop-blur-md mb-8 shadow-neon-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-neon-cyan opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-neon-cyan" />
              </span>
              <Snowflake className="w-3.5 h-3.5 text-neon-cyan" />
              <span className="text-sm font-mono text-cyber-foreground/90 tracking-wide">
                已收录 {totalTools}+ AI工具
              </span>
            </div>

            <h1 className="font-orbitron font-black tracking-tight leading-[1.08] text-4xl md:text-6xl lg:text-7xl mb-6">
              <span className="text-cyber-foreground">发现全球最新</span>
              <span className="text-gradient-hero">AI工具</span>
            </h1>

            <p className="text-base md:text-xl text-cyber-muted-foreground mb-9 font-mono max-w-2xl mx-auto leading-relaxed tracking-wide">
              聚合全球 AI 软件、开源项目与最新资讯
            </p>

            {/* CTA Buttons */}
            <div className="inline-flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/tools"
                className="btn-cyber-glow inline-flex items-center justify-center gap-2 text-base md:text-lg px-9 py-4"
              >
                浏览工具
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                href="/news"
                className="btn-cyber-outline-neon inline-flex items-center justify-center gap-2 text-base md:text-lg px-9 py-4"
              >
                最新资讯
              </Link>
            </div>
          </div>
        </div>

        {/* 首屏底部发丝光带 */}
        <div className="hero-horizon" aria-hidden="true" />

        {/* Stats Section */}
        <div className="relative">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard value={`${totalTools}+`} label="AI工具" icon={Cpu} color="green" />
              <StatCard value={`${totalOpensource}+`} label="开源项目" icon={Terminal} color="cyan" />
              <StatCard value={`${totalCategories}+`} label="工具分类" icon={Globe} color="magenta" />
              <StatCard value="每日" label="自动更新" icon={Radio} color="yellow" />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Tools */}
      <section className="py-16 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-orbitron font-bold text-cyber-foreground uppercase tracking-wider heading-frost"> 热门工具
              </h2>
              <p className="text-cyber-muted-foreground mt-1 font-mono text-sm">本周最受欢迎的AI工具</p>
            </div>
            <Link
              href="/tools"
              className="btn-cyber-outline text-xs py-2 px-4"
            >
              查看全部
              <ArrowRight className="w-4 h-4 inline ml-1" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories-section" className="py-16 relative">
        <div className="absolute inset-0 bg-cyber-muted/10" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <h2 className="text-2xl font-orbitron font-bold text-cyber-foreground uppercase tracking-wider text-center heading-frost heading-frost-center mb-14"> 探索AI工具分类
          </h2>
          <CategoryGridClient categories={categoryCards} />
        </div>
      </section>

      {/* 今日最热 + 热门话题 */}
      <section className="py-8 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-1">
              <TodayHot />
            </div>
            <div className="lg:col-span-3">
              {hotTags.length > 0 && (
                <div>
                  <div className="flex items-center gap-4 mb-4">
                    <span className="text-xs font-orbitron font-bold text-neon-cyan uppercase tracking-wider">🏷️ 热门话题</span>
                    <div className="flex-1 h-px bg-gradient-to-r from-neon-cyan/50 to-transparent" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {hotTags.map(([tag, count]) => (
                      <Link
                        key={tag}
                        href={`/user-share?search=${encodeURIComponent(tag)}`}
                        className="group inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-cyber-border bg-cyber-card hover:border-neon-cyan/50 hover:text-neon-cyan hover:bg-neon-cyan/5 transition-all duration-200"
                        style={{ clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))' }}
                      >
                        <span>#{tag}</span>
                        <span className="text-[10px] text-cyber-muted-foreground/50 group-hover:text-neon-cyan/50">{count}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* User Shares */}
      <section className="py-16 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-orbitron font-bold text-cyber-foreground uppercase tracking-wider heading-frost"> 用户分享
              </h2>
              <p className="text-cyber-muted-foreground mt-1 font-mono text-sm">工具分享、技术交流、社区问答，最新社区动态</p>
            </div>
            <Link
              href="/user-share"
              className="btn-cyber-outline text-xs py-2 px-4"
            >
              查看更多
              <ArrowRight className="w-4 h-4 inline ml-1" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestShares.slice(0, 6).map((share) => {
              const shareImages = getShareImages(share.id, share.images)
              return (
                <Link
                  key={share.id}
                  href={`/user-share`}
                  className="card-cyber p-0 overflow-hidden flex flex-col h-[320px] group"
                >
                  {/* 工具信息 - 固定高度 */}
                  <div className="p-4 border-b border-cyber-border flex-shrink-0">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-10 h-10 flex items-center justify-center text-lg font-bold text-cyber-background flex-shrink-0 clip-chamfer-sm"
                        style={{ 
                          background: share.type === 'life' 
                            ? 'linear-gradient(135deg, rgb(var(--accent-cyan-rgb)) 0%, rgb(var(--accent-magenta-rgb)) 100%)'
                            : share.type === 'tech_share'
                            ? 'linear-gradient(135deg, rgb(var(--accent-primary-rgb)) 0%, rgb(var(--accent-cyan-rgb)) 100%)'
                            : share.type === 'qa_help' || share.type === 'lottery'
                            ? 'linear-gradient(135deg, rgb(var(--accent-magenta-rgb)) 0%, rgb(var(--accent-red-rgb)) 100%)'
                            : 'linear-gradient(135deg, rgb(var(--accent-primary-rgb)) 0%, rgb(var(--accent-cyan-rgb)) 100%)',
                          boxShadow: share.type === 'tool' ? '0 0 10px rgba(var(--accent-primary-rgb),0.3)' : 'none'
                        }}
                      >
                        {share.type === 'life' ? '💬' 
                          : share.type === 'tech_share' ? '⚡'
                          : share.type === 'qa_help' ? '❓'
                          : share.type === 'lottery' ? '🎁'
                          : share.tool?.name 
                            ? share.tool.name.trim().charAt(0).toUpperCase() 
                            : share.submitToolName 
                              ? share.submitToolName.trim().charAt(0).toUpperCase() 
                              : '🔧'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-orbitron font-bold text-cyber-foreground truncate group-hover:text-neon-green transition-colors">
                          {share.tool?.name || share.submitToolName || (share.type === 'life' ? '生活动态' : share.type === 'tech_share' ? '技术分享' : share.type === 'qa_help' ? '问答求助' : share.type === 'lottery' ? '抽奖活动' : '工具分享')}
                        </h3>
                        <p className="text-xs text-cyber-muted-foreground truncate font-mono">{share.tool?.shortDesc || share.tool?.description?.slice(0, 30) || share.submitToolDesc || (share.type === 'life' ? '来自社区的精彩分享' : share.type === 'tech_share' ? '技术交流与分享' : share.type === 'qa_help' ? '社区问答求助' : share.type === 'lottery' ? '来试试手气，奖品等你拿' : '用户提交的AI工具')}</p>
                      </div>
                    </div>
                  </div>
                  
                  {/* 分享内容 - 自适应高度 */}
                  <div className="p-4 flex-1 flex flex-col min-h-0">
                    {/* 用户信息 */}
                    <div className="flex items-center gap-2 mb-2 flex-shrink-0">
                      {share.user?.avatarUrl ? (
                        <div className="w-6 h-6 clip-chamfer-sm overflow-hidden flex-shrink-0">
                          <img src={share.user.avatarUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div 
                          className="w-6 h-6 flex items-center justify-center text-cyber-background text-xs font-medium clip-chamfer-sm"
                          style={{ 
                            background: `linear-gradient(135deg, rgb(var(--accent-magenta-rgb)) 0%, rgb(var(--accent-cyan-rgb)) 100%)`,
                          }}
                        >
                          {share.user.username.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="text-sm text-cyber-foreground font-mono">{share.user.username}</span>
                      {share.user?.role === 'ADMIN' && (
                        <span className="px-1 py-0.5 text-[8px] font-bold text-black" style={{ background: 'linear-gradient(135deg, #ffd700, #ff8c00)', clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))' }}>
                          👑 站长
                        </span>
                      )}
                      <span className={`text-[9px] px-1.5 py-0.5 font-bold clip-chamfer-sm ${
                        share.type === 'tool' ? 'bg-neon-yellow/20 text-neon-yellow' 
                        : share.type === 'tech_share' ? 'bg-neon-cyan/20 text-neon-cyan'
                        : share.type === 'qa_help' ? 'bg-neon-magenta/20 text-neon-magenta' : share.type === 'lottery' ? 'bg-amber-400/20 text-amber-400'
                        : 'bg-neon-green/20 text-neon-green'
                      }`}>
                        {share.type === 'tool' ? '工具圈' : share.type === 'tech_share' ? '技术' : share.type === 'qa_help' ? '问答' : share.type === 'lottery' ? '抽奖' : '生活圈'}
                      </span>
                      <span className="text-xs text-cyber-muted-foreground font-mono">
                        {new Date(share.createdAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    
                    {/* 分享文字 - 固定行数 */}
                    <p className="text-cyber-muted-foreground text-sm line-clamp-2 mb-3 flex-shrink-0 font-mono">
                      {share.content}
                    </p>
                    
                    {/* 分享图片 - 固定高度区域 */}
                    <div className="flex-1 min-h-0 flex items-end">
                      {shareImages.length > 0 ? (
                        <div className="flex gap-2">
                          {shareImages.slice(0, 3).map((img, idx) => (
                            <div key={idx} className="w-16 h-16 clip-chamfer-sm overflow-hidden bg-cyber-muted border border-cyber-border flex-shrink-0">
                              <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
                            </div>
                          ))}
                          {shareImages.length > 3 && (
                            <div className="w-16 h-16 clip-chamfer-sm bg-cyber-muted border border-cyber-border flex items-center justify-center text-xs text-cyber-muted-foreground flex-shrink-0 font-mono">
                              +{shareImages.length - 3}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="w-full h-16 clip-chamfer-sm bg-cyber-muted/50 border border-cyber-border flex items-center justify-center text-xs text-cyber-muted-foreground font-mono">
                          {share.type === 'tech_share' ? '📝 技术分享' : share.type === 'qa_help' ? '❓ 问答求助' : share.type === 'lottery' ? '🎁 抽奖活动' : '📷 暂无图片'}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* 互动数据 - 固定底部 */}
                  <div className="px-4 py-3 border-t border-cyber-border flex items-center gap-4 text-sm text-cyber-muted-foreground flex-shrink-0 font-mono">
                    <span className="flex items-center gap-1">
                      <Heart className="w-4 h-4 text-neon-magenta" />
                      {share.likes}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle className="w-4 h-4 text-neon-cyan" />
                      {Number(share._count.comments || 0)}
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* Latest News */}
      <section className="py-16 relative">
        <div className="absolute inset-0 bg-cyber-muted/10" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-orbitron font-bold text-cyber-foreground uppercase tracking-wider heading-frost"> AI资讯
              </h2>
              <p className="text-cyber-muted-foreground mt-1 font-mono text-sm">全球AI行业最新动态</p>
            </div>
            <Link
              href="/news"
              className="btn-cyber-outline text-xs py-2 px-4"
            >
              更多资讯
              <ArrowRight className="w-4 h-4 inline ml-1" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {latestNews.length > 0 ? latestNews.map((news) => (
              <Link
                key={news.id}
                href={`/news/${news.id}`}
                className="card-cyber p-6"
              >
                <div className="text-sm text-cyber-muted-foreground mb-2 font-mono">
                  {news.sourceName} · {new Date(news.publishedAt || news.createdAt).toLocaleDateString('zh-CN')}
                </div>
                <h3 className="font-orbitron font-bold text-cyber-foreground mb-1 line-clamp-2 group-hover:text-neon-green transition-colors">
                  {news.title}
                </h3>
                {(news as any).titleZh && (
                  <h4 className="text-sm text-neon-cyan/80 mb-2 line-clamp-2 font-medium">
                    {(news as any).titleZh}
                  </h4>
                )}
                <p className="text-sm text-cyber-muted-foreground line-clamp-2 font-mono">
                  {news.summary}
                </p>
              </Link>
            )) : (
              <div className="col-span-3 text-center py-12">
                <Terminal className="w-12 h-12 text-cyber-muted-foreground mx-auto mb-4" />
                <p className="text-cyber-muted-foreground font-mono">资讯模块开发中...</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-neon-green/5 via-cyber-muted/10 to-neon-magenta/5" />
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(90deg, rgba(var(--accent-primary-rgb),0.03) 1px, transparent 1px), linear-gradient(rgba(var(--accent-primary-rgb),0.03) 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }} />
        
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative">
          <h2 className="text-3xl md:text-4xl font-orbitron font-black text-cyber-foreground uppercase tracking-wider mb-4">
            发现更多<span className="text-neon-green">AI工具</span>
          </h2>
          <p className="text-cyber-muted-foreground mb-8 font-mono">
            提交你的AI产品，或分享你的使用体验
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/submit"
              className="btn-cyber-glow inline-flex items-center justify-center gap-2 px-8 py-4"
            >
              <Zap className="w-5 h-5" />
              提交工具
            </Link>
            <Link
              href="/user-share"
              className="btn-cyber-glow-magenta inline-flex items-center justify-center gap-2 px-8 py-4"
            >
              <MessageCircle className="w-5 h-5" />
              去分享
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
