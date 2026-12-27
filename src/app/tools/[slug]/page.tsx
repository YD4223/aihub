import Link from 'next/link'
import { ArrowLeft, ExternalLink, Github, Star, Calendar, Tag as TagIcon, Layers } from 'lucide-react'
import { notFound } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ToolShareSection from '@/components/ToolShareSection'
import FavoriteButton from '@/components/FavoriteButton'
import LikeButton from '@/components/LikeButton'
import ReportButton from '@/components/ReportButton'
import ShareExperienceButton from './ShareExperienceButton'
import ViewTracker from './ViewTracker'
import LiveStats from './LiveStats'
import { prisma } from '@/lib/prisma'
import { formatNumber, formatDate } from '@/lib/utils'
import type { Metadata } from 'next'

export const revalidate = 14400

// 显式声明按需 ISR：不预生成任何 slug（构建更快），首次访问生成后缓存，4 小时内直接命中缓存
// 未声明 generateStaticParams 时动态段会退化为每次请求都跑一遍服务端渲染（吃 Vercel CPU）
export async function generateStaticParams() {
  return []
}

interface ToolPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata(props: ToolPageProps): Promise<Metadata> {
  const params = await props.params;
  const tool = await prisma.tool.findUnique({
    where: { slug: params.slug },
    select: { name: true, shortDesc: true, description: true, isActive: true }
  })
  // 已下架工具在 metadata 阶段就短路，避免把下架内容的标题/简介写进 <head>
  // 注意：本路由挂了 tools/loading.tsx（Suspense 边界），响应头会先发 200 再流式渲染，
  // 因此这里的 notFound() 只能保证内容为 404 页，无法改变最终 HTTP 状态码
  if (!tool || !tool.isActive) notFound()
  return {
    title: `${tool.name} - AI工具详情 | AI Hub`,
    // description 为完整介绍，优先用于 SEO；shortDesc 是列表卡片用的简短句，仅作兜底
    description: tool.description || tool.shortDesc || `了解AI工具 ${tool.name} 的详细信息、功能特点和用户评价。`,
  }
}

// 根据字符串生成一致的颜色
function stringToColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const colors = [
    '#3B82F6', '#8B5CF6', '#EC4899', 'rgb(var(--accent-yellow-rgb))', '#10B981',
    '#EF4444', '#6366F1', '#14B8A6', '#F97316', '#84CC16'
  ]
  return colors[Math.abs(hash) % colors.length]
}

const pricingLabels: Record<string, string> = {
  FREE: '免费',
  FREEMIUM: '免费增值',
  PAID: '付费',
  OPEN_SOURCE: '开源',
  CONTACT: '联系询价',
}

// 玻璃拟态定价标签
const cyberPricingColors: Record<string, string> = {
  FREE: 'bg-neon-green/10 text-neon-green border-neon-green/35',
  FREEMIUM: 'bg-neon-cyan/10 text-neon-cyan border-neon-cyan/35',
  PAID: 'bg-neon-magenta/10 text-neon-magenta border-neon-magenta/35',
  OPEN_SOURCE: 'bg-neon-yellow/10 text-neon-yellow border-neon-yellow/35',
  CONTACT: 'bg-cyber-muted/30 text-cyber-muted-foreground border-cyber-border',
}

// 处理 tags 字符串为数组
function parseTags(tags: string | null): string[] {
  if (!tags) return []
  return tags.split(',').map(t => t.trim()).filter(Boolean)
}

export default async function ToolPage(props: ToolPageProps) {
  const params = await props.params;
  // 解码 URL 编码的 slug（处理中文等特殊字符）
  const decodedSlug = decodeURIComponent(params.slug)

  // 从数据库获取工具数据
  const tool = await prisma.tool.findUnique({
    where: { slug: decodedSlug },
    include: { category: true },
  })

  if (!tool || !tool.isActive) {
    notFound()
  }

  // 获取相关工具（同分类的其他工具）
  const relatedTools = await prisma.tool.findMany({
    where: {
      categoryId: tool.categoryId,
      isActive: true,
      id: { not: tool.id }
    },
    take: 3,
  })

  // 获取该工具的点赞总数
  const likeCountResult = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
    `SELECT COUNT(*) as total FROM user_like_tools WHERE tool_id = ${tool.id}`
  )
  const likeCount = Number(likeCountResult[0]?.total || 0)

  const tags = parseTags(tool.tags)
  const toolData = {
    id: tool.id,
    slug: tool.slug,
    name: tool.name,
    description: tool.shortDesc || tool.description || '',
    iconUrl: null,
    websiteUrl: tool.websiteUrl || '',
    category: tool.category?.name || '未分类'
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <div className="relative">
        {/* 页头极光氛围 */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden" aria-hidden="true">
          <div className="page-aurora page-aurora-a" />
          <div className="page-aurora page-aurora-b" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <Link
            href="/tools"
            className="group mb-6 inline-flex items-center gap-2 rounded-xl border border-cyber-border/70 bg-cyber-card/50 px-3.5 py-2 font-mono text-sm text-cyber-muted-foreground backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-neon-cyan/50 hover:text-neon-cyan"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            返回工具列表
          </Link>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2">
              {/* Header Card */}
              <div className="card-cyber p-6 sm:p-8">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
                  {/* Logo 徽章 */}
                  <div className="relative flex-shrink-0">
                    <div
                      className="absolute -inset-3 rounded-full bg-[radial-gradient(closest-side,rgba(var(--accent-cyan-rgb),0.28),transparent_72%)] blur-xl"
                      aria-hidden="true"
                    />
                    <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-cyber-border/70 bg-[linear-gradient(150deg,var(--glass-bg-a),var(--glass-bg-b))] shadow-[inset_0_1px_0_var(--glass-highlight),var(--glass-shadow)] sm:h-24 sm:w-24">
                      <span
                        className="font-orbitron text-4xl font-black sm:text-5xl"
                        style={{ color: stringToColor(tool.name) }}
                      >
                        {tool.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h1 className="break-words font-orbitron text-2xl font-bold text-cyber-foreground md:text-3xl">{tool.name}</h1>
                        {tool.category && (
                          <Link
                            href={`/tools?category=${tool.category.slug}`}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-cyber-border/70 bg-cyber-card/50 px-2.5 py-0.5 font-mono text-xs text-neon-cyan transition-colors hover:border-neon-cyan/60 hover:text-neon-cyan"
                          >
                            <Layers className="h-3 w-3" />
                            {tool.category.name}
                          </Link>
                        )}
                      </div>
                      <span className={`w-fit rounded-full border px-3 py-1 font-mono text-xs font-medium ${cyberPricingColors[tool.pricingType]}`}>
                        {pricingLabels[tool.pricingType]}
                      </span>
                    </div>

                    {tool.shortDesc && (
                      <p className="mt-3 font-mono text-base leading-relaxed text-cyber-muted-foreground sm:text-lg">{tool.shortDesc}</p>
                    )}

                    {/* Stats - 实时更新 */}
                    <div className="mt-4 flex flex-wrap items-center gap-2.5 font-mono text-xs text-cyber-muted-foreground sm:gap-3 sm:text-sm">
                      <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-cyber-border/60 bg-cyber-card/45 px-3 py-1.5">
                        <Star className="h-4 w-4 flex-shrink-0 text-neon-yellow" />
                        {formatNumber(tool.stars)} stars
                      </span>
                      <LiveStats toolId={tool.id} initialLikeCount={likeCount} initialViewCount={tool.viewCount} />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  {tool.websiteUrl && (
                    <a
                      href={tool.websiteUrl.replace(/^http:\/\//i, 'https://')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-cyber-glow gap-2 font-semibold"
                    >
                      <ExternalLink className="h-5 w-5" />
                      访问官网
                    </a>
                  )}
                  {tool.githubUrl && (
                    <a
                      href={tool.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-cyber-outline gap-2 font-semibold"
                    >
                      <Github className="h-5 w-5" />
                      GitHub
                    </a>
                  )}
                  <LikeButton toolId={tool.id} toolData={toolData} />
                  <FavoriteButton toolId={tool.id} toolData={toolData} />
                  <ShareExperienceButton
                    tool={{
                      id: tool.id,
                      name: tool.name,
                      slug: tool.slug,
                      shortDesc: tool.shortDesc || '',
                      logoUrl: tool.logoUrl,
                      categoryName: tool.category?.name
                    }}
                  />
                </div>
              </div>

              {/* Description（仅当与 shortDesc 不同时展示，避免重复） */}
              {tool.description && tool.description !== tool.shortDesc && (
                <div className="card-cyber mt-6 p-6 sm:p-8">
                  <h2 className="heading-frost mb-4 flex items-center gap-2 font-orbitron text-xl font-bold text-cyber-foreground">
                    工具介绍
                  </h2>
                  <p className="whitespace-pre-line font-mono leading-relaxed text-cyber-muted-foreground">{tool.description}</p>
                </div>
              )}

              {/* Tags */}
              {tags.length > 0 && (
                <div className="card-cyber mt-6 p-6 sm:p-8">
                  <h2 className="heading-frost mb-4 flex items-center gap-2 font-orbitron text-xl font-bold text-cyber-foreground">
                    标签
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="cursor-pointer rounded-full border border-cyber-border/70 bg-cyber-card/45 px-3.5 py-1.5 font-mono text-sm text-cyber-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-neon-cyan/50 hover:text-neon-cyan"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 分享讨论区域 */}
              <div id="share-section">
                <ToolShareSection
                  toolId={tool.id}
                  toolName={tool.name}
                  toolSlug={tool.slug}
                  toolDesc={tool.shortDesc || tool.description || ''}
                />
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Info Card */}
              <div className="card-cyber p-6">
                <h3 className="heading-frost mb-4 flex items-center gap-2 font-orbitron text-base font-bold text-cyber-foreground">
                  工具信息
                </h3>
                <div className="space-y-1 font-mono text-sm">
                  <div className="flex items-center justify-between rounded-lg px-2 py-2 transition-colors hover:bg-cyber-muted/20">
                    <span className="flex items-center gap-2 text-cyber-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" /> 发布日期
                    </span>
                    <span className="text-cyber-foreground">{formatDate(tool.createdAt)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg px-2 py-2 transition-colors hover:bg-cyber-muted/20">
                    <span className="flex items-center gap-2 text-cyber-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" /> 最后更新
                    </span>
                    <span className="text-cyber-foreground">{formatDate(tool.updatedAt)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg px-2 py-2 transition-colors hover:bg-cyber-muted/20">
                    <span className="flex items-center gap-2 text-cyber-muted-foreground">
                      <Layers className="h-3.5 w-3.5" /> 分类
                    </span>
                    <span className="text-cyber-foreground">{tool.category?.name || '未分类'}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg px-2 py-2 transition-colors hover:bg-cyber-muted/20">
                    <span className="flex items-center gap-2 text-cyber-muted-foreground">
                      <TagIcon className="h-3.5 w-3.5" /> 定价
                    </span>
                    <span className="text-cyber-foreground">{pricingLabels[tool.pricingType]}</span>
                  </div>
                </div>
              </div>

              {/* Related Tools */}
              {relatedTools.length > 0 && (
                <div className="card-cyber p-6">
                  <h3 className="heading-frost mb-4 flex items-center gap-2 font-orbitron text-base font-bold text-cyber-foreground">
                    相关工具
                  </h3>
                  <div className="space-y-2">
                    {relatedTools.map((related) => (
                      <Link
                        key={related.id}
                        href={`/tools/${related.slug}`}
                        className="group flex items-center gap-3 rounded-xl border border-transparent p-2.5 transition-all duration-200 hover:border-neon-cyan/35 hover:bg-cyber-card/50"
                      >
                        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-cyber-border/70 bg-[linear-gradient(150deg,var(--glass-bg-a),var(--glass-bg-b))] shadow-[inset_0_1px_0_var(--glass-highlight)]">
                          <span
                            className="font-orbitron text-lg font-bold"
                            style={{ color: stringToColor(related.name) }}
                          >
                            {related.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-orbitron text-sm font-semibold text-cyber-foreground transition-colors group-hover:text-neon-cyan">{related.name}</div>
                          <div className="truncate font-mono text-xs text-cyber-muted-foreground">{related.shortDesc}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Report */}
              <ReportButton
                type="tool"
                targetId={tool.id}
                targetTitle={tool.name}
              />
            </div>
          </div>
        </div>
      </div>

      <ViewTracker toolId={tool.id} />
      <Footer />
    </div>
  );
}
