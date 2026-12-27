import { Star, Code2, Terminal, GitFork, Cpu } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { prisma } from '@/lib/prisma'
import OpenSourceClient, { type OpenSourceTool } from './OpenSourceClient'
import PageHero from '@/components/PageHero'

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
    <div className="min-h-screen">
      <Navbar />

      {/* Header */}
      <PageHero
        icon={Code2}
        eyebrow="Open Source"
        title={<>开源<span className="text-gradient-hero">AI项目</span></>}
        subtitle="精选 GitHub 上最受欢迎的开源 AI 工具 · 完全免费 · 可本地部署"
      >
        {/* 统计条 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 lg:min-w-[420px]">
          {[
            { value: totalCount, label: '开源工具', icon: Terminal },
            { value: categoryList.length, label: '覆盖分类', icon: Cpu },
            { value: '100%', label: '免费使用', icon: Star },
            { value: '每日', label: '自动更新', icon: GitFork },
          ].map((stat) => (
            <div
              key={stat.label}
              className="group relative overflow-hidden rounded-2xl border border-cyber-border/70 bg-cyber-card/50 backdrop-blur-md p-4 shadow-neon-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-neon-green/45"
            >
              <stat.icon className="w-4 h-4 text-neon-green mb-2" />
              <div className="text-2xl font-orbitron font-black text-cyber-foreground tabular-nums leading-none">{stat.value}</div>
              <div className="text-xs text-cyber-muted-foreground font-mono mt-1.5">{stat.label}</div>
            </div>
          ))}
        </div>
      </PageHero>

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
