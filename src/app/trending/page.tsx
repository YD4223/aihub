import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import TrendingClient, { type TrendingTabsData } from './TrendingClient'
import { Trophy } from 'lucide-react'

export const metadata = {
  title: 'AI工具趋势榜 | AI Hub',
  description: '查看最热门的AI工具排名，基于用户互动和热度指数实时更新，发现大家都在用的AI工具。',
}

// 静态页 + ISR：三种榜单数据在构建期/后台再生时一次取好，切换 Tab 纯客户端、零请求
export const revalidate = 14400

const baseSelect = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  description: true,
  upvotes: true,
  stars: true,
  tags: true,
  category: { select: { name: true } },
} as const

async function getTrendingTabs(): Promise<TrendingTabsData> {
  const baseWhere = { isActive: true }
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

  const [trending, newest, rated] = await Promise.all([
    // 热度飙升 - 按总浏览量排序
    prisma.tool.findMany({
      where: baseWhere,
      orderBy: { viewCount: 'desc' },
      take: 20,
      select: {
        ...baseSelect,
        trendHistories: {
          orderBy: { date: 'desc' },
          take: 2,
          select: { rank: true, upvotes: true, viewCount: true, date: true },
        },
      },
    }),
    // 最新发布 - 最近30天按发布时间排序
    prisma.tool.findMany({
      where: { ...baseWhere, publishedAt: { gte: thirtyDaysAgo } },
      orderBy: { publishedAt: 'desc' },
      take: 20,
      select: baseSelect,
    }),
    // 评分最高 - 按 stars 排序
    prisma.tool.findMany({
      where: baseWhere,
      orderBy: { stars: 'desc' },
      take: 20,
      select: baseSelect,
    }),
  ])

  return { trending, newest, rated }
}

export default async function TrendingPage() {
  const data = await getTrendingTabs()

  return (
    <div className="min-h-screen bg-cyber-background">
      <Navbar />

      {/* Header - Cyberpunk Style */}
      <div className="relative border-b border-cyber-border overflow-hidden">
        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-neon-magenta/15 via-transparent to-neon-yellow/10" />
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(var(--accent-magenta-rgb),0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(var(--accent-magenta-rgb),0.02) 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }} />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative">
              <Trophy className="w-8 h-8 text-neon-yellow" />
              <div className="absolute inset-0 w-8 h-8 text-neon-magenta opacity-70 translate-x-[1px]" />
            </div>
            <span className="text-neon-magenta font-mono text-sm tracking-widest uppercase">Top Charts</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-orbitron font-black text-cyber-foreground mb-4 tracking-wide">
            <span className="text-neon-yellow">趋势</span>榜单
          </h1>
          <p className="text-cyber-muted-foreground font-mono max-w-2xl">
            {'>'} 发现近期增长最快的AI工具，把握技术趋势 // 实时排名
          </p>
        </div>
      </div>

      <TrendingClient data={data} />

      <Footer />
    </div>
  )
}
