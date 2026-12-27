import { Star, Code2, Terminal, GitFork, Cpu } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { prisma } from '@/lib/prisma'
import OpenSourceClient, { type OpenSourceTool } from './OpenSourceClient'

export const metadata = {
  title: '开源AI项目 | AI Hub',
  description: '发现优秀的开源AI项目，涵盖大语言模型、AI绘画、语音识别等热门开源工具，助力你的开发工作。',
}

// 静态页 + ISR：默认视图（全部开源项目，按 star 降序）构建期渲染好，分类/排序切换走客户端增量接口
export const revalidate = 14400

export default async function OpenSourcePage() {
  const where: any = { isActive: true, isOpenSource: true }

  const [rawTools, totalCount, categoryStats] = await Promise.all([
    prisma.tool.findMany({
      where,
      include: { category: true },
      orderBy: { stars: 'desc' },
      take: 50,
    }),
    prisma.tool.count({ where }),
    prisma.tool.groupBy({
      by: ['categoryId'],
      where,
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
    }),
  ])

  const categoryList = await prisma.category.findMany({
    where: { id: { in: categoryStats.map(c => c.categoryId).filter(Boolean) as number[] } },
    select: { id: true, name: true, slug: true },
  })

  const categoryCountMap: Record<number, number> = Object.fromEntries(
    categoryStats.map(c => [c.categoryId, c._count.id])
  )

  const initialTools: OpenSourceTool[] = rawTools.map((t: any) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    shortDesc: t.shortDesc ?? null,
    tags: t.tags ?? null,
    stars: Number(t.stars || 0),
    githubUrl: t.githubUrl ?? null,
    websiteUrl: t.websiteUrl ?? null,
    category: t.category ? { name: t.category.name, slug: t.category.slug } : null,
  }))

  return (
    <div className="min-h-screen bg-cyber-background">
      <Navbar />

      {/* Header - Cyberpunk Style */}
      <div className="relative border-b border-cyber-border overflow-hidden">
        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-neon-green/15 via-transparent to-neon-cyan/10" />
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(var(--accent-primary-rgb),0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(var(--accent-primary-rgb),0.02) 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }} />

        {/* Code rain effect overlay */}
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(var(--accent-primary-rgb),0.1) 2px, rgba(var(--accent-primary-rgb),0.1) 4px)'
        }} />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative">
              <Code2 className="w-8 h-8 text-neon-green" />
              <div className="absolute inset-0 w-8 h-8 text-neon-cyan opacity-70 translate-x-[1px]" />
            </div>
            <span className="text-neon-green font-mono text-sm tracking-widest uppercase">Open Source</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div>
              <h1 className="text-4xl md:text-5xl font-orbitron font-black text-cyber-foreground mb-4 tracking-wide">
                <span className="text-neon-green">开源</span>AI项目
              </h1>
              <p className="text-cyber-muted-foreground font-mono max-w-2xl">
                {'>'} 精选GitHub上最受欢迎的开源AI工具 // 完全免费 // 可本地部署
              </p>
            </div>

            {/* Stats - Holographic Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { value: totalCount, label: '开源工具', icon: Terminal },
                { value: categoryList.length, label: '覆盖分类', icon: Cpu },
                { value: '100%', label: '免费使用', icon: Star },
                { value: '每日', label: '自动更新', icon: GitFork },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="relative group"
                  style={{
                    clipPath: 'polygon(0 8px, 8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px))'
                  }}
                >
                  <div className="bg-cyber-card/80 border border-cyber-border p-4 hover:border-neon-green/50 transition-all duration-300">
                    <stat.icon className="w-5 h-5 text-neon-green mb-2" />
                    <div className="text-2xl font-orbitron font-bold text-cyber-foreground">{stat.value}</div>
                    <div className="text-xs text-cyber-muted-foreground font-mono">{stat.label}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <OpenSourceClient
        initialTools={initialTools}
        categories={categoryList}
        categoryCountMap={categoryCountMap}
        totalCount={totalCount}
      />

      <Footer />
    </div>
  )
}
