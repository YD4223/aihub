import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import CategoryFilter from '@/components/CategoryFilter'
import ToolsSearchBar from '@/components/ToolsSearchBar'
import ToolsClient, { type ToolListItem } from './ToolsClient'
import PageHero from '@/components/PageHero'
import { Terminal } from 'lucide-react'

const ITEMS_PER_PAGE = 12

export const metadata = {
  title: 'AI工具大全 | AI Hub',
  description: '浏览超过800个AI工具，涵盖聊天对话、图像生成、代码助手等16个分类，找到最适合你的AI工具。',
}

// 静态页 + ISR：筛选/搜索/分页在客户端完成，避免每次带参数访问都执行服务端渲染
export const revalidate = 14400

function toListItem(t: any): ToolListItem {
  return {
    id: Number(t.id),
    name: t.name,
    slug: t.slug,
    shortDesc: t.shortDesc ?? null,
    logoUrl: t.logoUrl ?? null,
    websiteUrl: t.websiteUrl ?? null,
    githubUrl: t.githubUrl ?? null,
    pricingType: t.pricingType,
    stars: Number(t.stars || 0),
    upvotes: Number(t.upvotes || 0),
    viewCount: Number(t.viewCount || 0),
    isOpenSource: Boolean(t.isOpenSource),
    tags: t.tags ?? null,
    category: t.category ? { name: t.category.name, slug: t.category.slug } : null,
  }
}

/** 构建期只预渲染默认视图（全部工具，按 star 降序，第 1 页） */
async function getInitialTools() {
  const where = { status: 'approved', isActive: true } as const

  const [total, tools] = await Promise.all([
    prisma.tool.count({ where }),
    prisma.tool.findMany({
      where,
      include: { category: true },
      orderBy: { stars: 'desc' },
      take: ITEMS_PER_PAGE,
    }),
  ])

  let likeMap = new Map<number, number>()
  if (tools.length > 0) {
    const ids = tools.map((t) => t.id)
    const likeCounts = await prisma.$queryRaw<Array<{ tool_id: number; count: number }>>(Prisma.sql`
      SELECT tool_id, COUNT(*)::int as count FROM user_like_tools
      WHERE tool_id IN (${Prisma.join(ids)})
      GROUP BY tool_id
    `)
    likeMap = new Map(likeCounts.map((l) => [Number(l.tool_id), Number(l.count)]))
  }

  return {
    total,
    tools: tools.map((t: any) => ({
      ...toListItem(t),
      upvotes: likeMap.get(t.id) || 0,
    })),
  }
}

export default async function ToolsPage() {
  const [{ tools: initialTools, total: initialTotal }, categories] = await Promise.all([
    getInitialTools(),
    prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
  ])

  return (
    <div className="min-h-screen">
      <Navbar />

      {/* Header */}
      <PageHero
        icon={Terminal}
        eyebrow="AI Toolbox"
        title={<>AI<span className="text-gradient-hero">工具库</span></>}
        subtitle="发现和探索全球最新的 AI 工具，按分类、来源与热度自由筛选"
      >
        <div className="w-full lg:w-[440px]">
          <ToolsSearchBar />
        </div>
      </PageHero>

      <CategoryFilter categories={categories} />

      {/* Tools Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ToolsClient initialTools={initialTools} initialTotal={initialTotal} />
      </div>

      <Footer />
    </div>
  )
}
