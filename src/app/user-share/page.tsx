import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import UserShareCard from '@/components/UserShareCard'
import SharePageClient from './SharePageClient'
import LiveShareStats from './LiveShareStats'
import SiteAnnouncement from '@/components/SiteAnnouncement'
import SignInCard from '@/components/SignInCard'
import SortBar from './SortBar'
import ShareLayout from './ShareLayout'
import { LAYOUT_COOKIE, parseLayout, type LayoutKey } from './layouts'
import { parseSort, type SortKey } from './sorts'
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Wrench,
  Sparkles,
  Users,
  TrendingUp,
  Radio,
  Code,
  Gift,
  ArrowUpRight,
} from 'lucide-react'
import { getShareImages } from '@/lib/share-image'
import { settleDueLotteries } from '@/lib/lottery'

export const metadata: Metadata = {
  title: '社区分享 | AI Hub',
  description: 'AI工具用户社区，分享你的AI工具使用心得、技巧和经验，与AI爱好者交流互动。',
}

export const dynamic = 'force-dynamic'

interface UserSharePageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

const PAGE_SIZE = 24

const TABS = [
  {
    key: 'tool',
    type: 'tool',
    label: '工具圈',
    Icon: Wrench,
    countKey: 'toolCount',
    active: 'border-neon-green/60 bg-neon-green/15 text-neon-green',
  },
  {
    key: 'life',
    type: 'life',
    label: '生活圈',
    Icon: Sparkles,
    countKey: 'lifeCount',
    active: 'border-neon-cyan/60 bg-neon-cyan/15 text-neon-cyan',
  },
  {
    key: 'tech',
    type: 'tech_share',
    label: '技术分享',
    Icon: Code,
    countKey: 'techCount',
    active: 'border-neon-magenta/60 bg-neon-magenta/15 text-neon-magenta',
  },
  {
    key: 'lottery',
    type: 'lottery',
    label: '抽奖',
    Icon: Gift,
    countKey: 'lotteryCount',
    active: 'lottery-tab',
  },
] as const

type TabConfig = (typeof TABS)[number]

const SPONSORS = [
  { href: 'https://sim.pst1.top', title: 'Sim帕沙特商城', desc: 'gg卡 · haha卡 · Lucky2 Sim' },
  { href: 'https://my.dnshe.com/go.php?code=mnieBD6dxF', title: 'DNSHE 免费域名', desc: '注册免费领 3 个免费域名' },
  { href: 'https://hero-sms.com/?ref=1256299', title: 'HeroSMS', desc: '虚拟号码接码 · 注册海外服务必备' },
  { href: 'https://bewild.ai?code=9JY5HSYX', title: '海外 AI 充值平台', desc: 'ChatGPT / Claude 代充值 · 快捷稳定' },
]

/** 构建 Prisma 查询条件（类型 + 关键词搜索） */
function buildWhere(type: string, search?: string) {
  const where: any = { status: 'approved', type }
  if (search) {
    const s = search.toLowerCase()
    const or: any[] = [
      { content: { contains: s, mode: 'insensitive' } },
      { user: { username: { contains: s, mode: 'insensitive' } } },
      { tags: { contains: s, mode: 'insensitive' } },
    ]
    if (type === 'tool') {
      or.push({ submitToolName: { contains: s, mode: 'insensitive' } })
      or.push({ tool: { name: { contains: s, mode: 'insensitive' } } })
    }
    where.OR = or
  }
  return where
}

/** 把数据库行转成页面/卡片用的字段（保持与 UserShareCard 兼容） */
function mapShare(s: any) {
  return {
    id: s.id,
    content: s.content,
    images: JSON.stringify(getShareImages(s.id, s.images)),
    video: s.video,
    likes: s.likes,
    viewCount: s.viewCount || 0,
    status: s.status,
    type: s.type,
    tags: s.tags,
    createdAt: s.createdAt,
    userId: s.userId,
    toolId: s.toolId,
    pinnedUntil: s.pinnedUntil,
    submitToolName: s.submitToolName,
    submitToolWebsite: s.submitToolWebsite,
    submitToolDesc: s.submitToolDesc,
    submitToolCategory: s.submitToolCategory,
    submitToolPricing: s.submitToolPricing,
    submitToolGithub: s.submitToolGithub,
    submitToolLogo: s.submitToolLogo,
    userName: s.user?.username,
    userAvatarUrl: s.user?.avatarUrl,
    userRole: s.user?.role,
    toolName: s.tool?.name,
    toolSlug: s.tool?.slug,
    toolShortDesc: s.tool?.shortDesc,
    toolDescription: s.tool?.description,
    toolWebsiteUrl: s.tool?.websiteUrl,
    toolGithubUrl: s.tool?.githubUrl || null,
    toolLogoUrl: s.tool?.logoUrl,
    toolTags: s.tool?.tags,
    toolViewCount: s.tool?.viewCount || 0,
    categoryName: s.tool?.category?.name,
    categorySlug: s.tool?.category?.slug,
    commentsCount: s.comments?.length || 0,
  }
}

/**
 * 按圈子类型取一页分享：
 * 先轻量取出该圈子的候选行（id/赞/评论数/浏览/时间/置顶），在内存里按排序规则排好，
 * 再按当前页的 id 取完整数据——支持热门综合分、评论数等 Prisma orderBy 表达不了的排序。
 */
async function getShares(type: string, sort: SortKey, search: string | undefined, page: number, userId: number | null = null) {
  // 抽奖圈子：先把已到点未开奖的抽奖自动结算，保证首屏展示最新中奖结果
  if (type === 'lottery') {
    await settleDueLotteries()
  }
  const candidates = await prisma.share.findMany({
    where: buildWhere(type, search),
    select: {
      id: true,
      likes: true,
      viewCount: true,
      createdAt: true,
      pinnedUntil: true,
      _count: { select: { comments: { where: { status: 'approved' } } } },
    },
  })

  const now = Date.now()
  const rows = candidates.map((c) => {
    const comments = (c as any)._count?.comments ?? 0
    const pinned = !!(c.pinnedUntil && new Date(c.pinnedUntil).getTime() > now)
    const ageDays = Math.max(0, (now - new Date(c.createdAt).getTime()) / 86400000)
    // 热门综合分：赞 10 分 / 评论 6 分 / 浏览 0.05 分（上限 5000）/ 14 天内的新鲜度加分
    const hot =
      c.likes * 10 +
      comments * 6 +
      Math.min(c.viewCount || 0, 5000) * 0.05 +
      Math.max(0, 14 - ageDays) * 3
    return {
      id: c.id,
      likes: c.likes,
      comments,
      views: c.viewCount || 0,
      createdAt: new Date(c.createdAt).getTime(),
      pinned,
      hot,
    }
  })

  rows.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    let diff = 0
    if (sort === 'hot') diff = b.hot - a.hot
    else if (sort === 'likes') diff = b.likes - a.likes
    else if (sort === 'comments') diff = b.comments - a.comments
    else if (sort === 'views') diff = b.views - a.views
    if (diff !== 0) return diff
    return b.createdAt - a.createdAt
  })

  const total = rows.length
  const pageIds = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => r.id)
  if (pageIds.length === 0) return { shares: [] as any[], total }

  const full = await prisma.share.findMany({
    where: { id: { in: pageIds } },
    include: {
      user: { select: { username: true, avatarUrl: true, role: true } },
      tool: { include: { category: { select: { name: true, slug: true } } } },
      comments: { where: { status: 'approved' }, select: { id: true } },
      _count: { select: { lotteryEntries: true } },
      lotteryEntries: {
        where: {
          OR: [
            { isWinner: true },
            ...(userId ? [{ userId }] : []),
          ],
        },
        select: {
          userId: true,
          isWinner: true,
          user: { select: { id: true, username: true, avatarUrl: true } },
        },
      },
    },
  })
  const byId = new Map(full.map((s) => [s.id, s]))
  const shares = pageIds
    .map((id) => byId.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => {
      const m: any = mapShare(s)
      if (s.type === 'lottery') {
        const entries = (s as any).lotteryEntries || []
        m.lotteryPrize = (s as any).lotteryPrize || null
        m.lotteryEndsAt = (s as any).lotteryEndsAt || null
        m.lotteryWinnerCount = (s as any).lotteryWinnerCount || 1
        m.lotteryDrawnAt = (s as any).lotteryDrawnAt || null
        m.lotteryEntryCount = (s as any)._count?.lotteryEntries ?? 0
        m.lotteryJoined = userId ? entries.some((e: any) => e.userId === userId) : false
        m.lotteryWinners = entries.filter((e: any) => e.isWinner).map((e: any) => e.user)
      }
      return m
    })
  return { shares, total }
}

// 统计数字 60 秒缓存一份（同一实例内复用），减少每次 SSR 的重复聚合查询
let statsCache: { at: number; data: any } | null = null

async function getStats() {
  if (statsCache && Date.now() - statsCache.at < 60_000) return statsCache.data
  const [toolCount, lifeCount, techCount, lotteryCount, totalLikes, totalComments] = await Promise.all([
    prisma.share.count({ where: { type: 'tool', status: 'approved' } }),
    prisma.share.count({ where: { type: 'life', status: 'approved' } }),
    prisma.share.count({ where: { type: 'tech_share', status: 'approved' } }),
    prisma.share.count({ where: { type: 'lottery', status: 'approved' } }),
    prisma.share.aggregate({ _sum: { likes: true }, where: { status: 'approved' } }),
    prisma.shareComment.count({ where: { status: 'approved' } }),
  ])

  const data = {
    toolCount,
    lifeCount,
    techCount,
    lotteryCount,
    totalLikes: totalLikes._sum.likes || 0,
    totalComments,
  }
  statsCache = { at: Date.now(), data }
  return data
}

// 热门话题标签 60 秒缓存（同一实例内复用），避免每次 SSR 都全表扫描拆分
let tagsCache: { at: number; data: Array<{ name: string; count: number }> } | null = null

// 获取热门话题标签
async function getPopularTags() {
  if (tagsCache && Date.now() - tagsCache.at < 60_000) return tagsCache.data
  // 先用原始 SQL 取回 tags 列，再在 JS 里拆解，避免 unnest 在 Prisma 中的兼容问题
  try {
    const rows = await prisma.$queryRaw<Array<{ tags: string | null }>>`
      SELECT tags FROM shares
      WHERE tags IS NOT NULL AND tags != '' AND status = 'approved'
    `
    const freq = new Map<string, number>()
    for (const row of rows) {
      if (!row.tags) continue
      row.tags.split(',').map(t => t.trim()).filter(Boolean).forEach(tag => {
        freq.set(tag, (freq.get(tag) || 0) + 1)
      })
    }
    const data = Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => ({ name, count }))
    tagsCache = { at: Date.now(), data }
    return data
  } catch (error) {
    console.error('获取热门标签失败:', error)
    return []
  }
}

/** 服务端小组件：侧边栏卡片 */
function Panel({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-cyber-border bg-cyber-card p-5">
      <h3 className="mb-3 flex items-center gap-2 font-orbitron text-[13px] font-bold uppercase tracking-wider text-cyber-foreground">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  )
}

export default async function UserSharePage(props: UserSharePageProps) {
  const searchParams = await props.searchParams
  const searchRaw = typeof searchParams.search === 'string' ? searchParams.search.trim() : ''
  const search = searchRaw || undefined
  const tabParam = typeof searchParams.tab === 'string' ? searchParams.tab : 'tool'
  const tabCfg: TabConfig = TABS.find((t) => t.key === tabParam) ?? TABS[0]
  const tab = tabCfg.key
  const page = Math.max(1, parseInt(String(searchParams.page || '1')) || 1)

  // 排序优先级：URL 显式指定 > 用户保存的默认排序（cookie）> 最新
  const cookieStore = await cookies()
  const layout: LayoutKey = parseLayout(cookieStore.get(LAYOUT_COOKIE)?.value) || 'list'
  const urlSort = parseSort(typeof searchParams.sort === 'string' ? searchParams.sort : null)
  const sort: SortKey = urlSort || 'latest'

  // 鉴权：验证是否已登录（未登录则显示登录提示）
  const token = cookieStore.get('auth_token')?.value
  let isLoggedIn = false
  let currentUserId: number | null = null
  if (token) {
    try {
      const userResult = await prisma.$queryRawUnsafe<Array<any>>(
        `SELECT id FROM users WHERE "sessionToken" = $1`,
        token
      )
      isLoggedIn = Array.isArray(userResult) && userResult.length > 0
      if (isLoggedIn) currentUserId = Number(userResult[0].id)
    } catch {}
  }

  if (!isLoggedIn) {
    return <LoginPrompt />
  }

  let currentShares: any[] = []
  let total = 0
  let stats: any = { toolCount: 0, lifeCount: 0, techCount: 0, lotteryCount: 0, totalLikes: 0, totalComments: 0 }
  let popularTags: Array<{ name: string; count: number }> = []
  try {
    const [res, s, tags] = await Promise.all([
      getShares(tabCfg.type, sort, search, page, currentUserId),
      getStats(),
      getPopularTags(),
    ])
    currentShares = res.shares
    total = res.total
    stats = s
    popularTags = tags
  } catch (error) {
    console.error('加载分享数据失败（可能是数据库超限）:', error)
  }

  // 搜索时自动跳到有结果的圈子
  if (search && total === 0) {
    let redirectTab: string | null = null
    for (const t of TABS) {
      if (t.key === tab) continue
      const cnt = await prisma.share.count({ where: buildWhere(t.type, search) }).catch(() => 0)
      if (cnt > 0) {
        redirectTab = t.key
        break
      }
    }
    if (redirectTab) {
      redirect(`/user-share?tab=${redirectTab}&search=${encodeURIComponent(search)}${sort !== 'latest' ? `&sort=${sort}` : ''}`)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const buildPageUrl = (p: number) => {
    const params = new URLSearchParams({ tab, sort })
    if (search) params.set('search', search)
    if (p > 1) params.set('page', String(p))
    return `/user-share?${params.toString()}`
  }
  const tabHref = (key: string) => {
    const params = new URLSearchParams({ tab: key, sort })
    if (search) params.set('search', search)
    return `/user-share?${params.toString()}`
  }
  const clearSearchHref = `/user-share?${new URLSearchParams({ tab, sort }).toString()}`

  const placeholder =
    tab === 'tool' ? '搜索工具、体验分享...' :
    tab === 'tech' ? '搜索技术分享...' :
    tab === 'lottery' ? '搜索抽奖...' :
    '搜索生活动态...'

  const emptyLabel =
    tab === 'tool' ? '工具分享' : tab === 'tech' ? '技术分享' : tab === 'lottery' ? '抽奖' : '生活动态'

  const publishLabel =
    tab === 'tool' ? '提交工具' : tab === 'tech' ? '写技术分享' : tab === 'lottery' ? '发布抽奖' : '发布动态'

  return (
    <div className="min-h-screen bg-cyber-background">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        {/* 站内公告：提到页面最顶部，进来第一眼就能看到 */}
        <SiteAnnouncement />

        {/* 页面标题 + 统计条 */}
        <header className="mb-6 mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.22em] text-neon-green">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Community Feed
            </div>
            <h1 className="font-orbitron text-2xl font-black tracking-tight text-cyber-foreground md:text-[30px]">
              发现与<span className="text-neon-green">分享</span>
            </h1>
            <p className="mt-1.5 font-mono text-[13px] text-cyber-muted-foreground">
              探索社区精选的 AI 工具，分享你的生活点滴
            </p>
          </div>
          <LiveShareStats initialStats={stats} />
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_296px]">
          {/* 主栏 */}
          <div className="min-w-0">
            {/* 吸顶工具栏：圈子切换 + 发布按钮 */}
            <div className="sticky top-16 z-30 -mx-2 mb-4 px-2 py-2">
              <div className="flex items-center gap-2 rounded-2xl border border-cyber-border bg-cyber-card/90 p-1.5 shadow-lg shadow-black/20 backdrop-blur-md">
                <div className="flex flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {TABS.map((t) => {
                    const active = t.key === tab
                    const Icon = t.Icon
                    return (
                      <Link
                        key={t.key}
                        href={tabHref(t.key)}
                        aria-current={active ? 'page' : undefined}
                        className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors ${
                          t.key === 'lottery'
                            ? 'lottery-tab'
                            : active
                              ? t.active
                              : 'border-transparent text-cyber-muted-foreground hover:bg-cyber-muted/70 hover:text-cyber-foreground'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {t.label}
                        <span
                          className={`ml-0.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                            active ? 'bg-black/20' : 'bg-cyber-muted text-cyber-muted-foreground'
                          }`}
                        >
                          {stats[t.countKey]}
                        </span>
                      </Link>
                    )
                  })}
                </div>
                <SharePageClient mode={tab as 'tool' | 'life' | 'tech' | 'lottery'} />
              </div>
            </div>

            {/* 搜索 + 排序 */}
            <div className="mb-5 rounded-2xl border border-cyber-border bg-cyber-card p-4">
              <form action="/user-share" method="get" className="relative">
                <input type="hidden" name="tab" value={tab} />
                <input type="hidden" name="sort" value={sort} />
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyber-muted-foreground" />
                <input
                  type="text"
                  name="search"
                  defaultValue={search || ''}
                  placeholder={placeholder}
                  aria-label="搜索分享"
                  className="w-full rounded-xl border border-cyber-border bg-cyber-background py-2.5 pl-10 pr-28 font-mono text-sm text-cyber-foreground outline-none transition-colors placeholder:text-cyber-muted-foreground/70 focus:border-neon-green/60"
                />
                <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  {search && (
                    <Link
                      href={clearSearchHref}
                      title="清除搜索"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-cyber-muted-foreground transition-colors hover:bg-cyber-muted hover:text-cyber-foreground"
                    >
                      ×
                    </Link>
                  )}
                  <button
                    type="submit"
                    className="rounded-lg bg-neon-green/15 px-3 py-1.5 text-xs font-bold text-neon-green transition-colors hover:bg-neon-green/25"
                  >
                    搜索
                  </button>
                </div>
              </form>

              <SortBar tab={tab} search={search} sort={sort} layout={layout} />
            </div>

            {/* 搜索结果提示 */}
            {search && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neon-green/25 bg-neon-green/[0.06] px-4 py-3">
                <span className="font-mono text-[13px] text-cyber-foreground">
                  搜索 “<span className="font-bold text-neon-green">{search}</span>” 的结果
                  <span className="ml-2 text-cyber-muted-foreground">{total} 条</span>
                </span>
                <Link
                  href={clearSearchHref}
                  className="inline-flex items-center gap-1 font-mono text-[13px] font-medium text-neon-green hover:text-neon-cyan"
                >
                  清除搜索
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {/* 内容列表 */}
            {currentShares.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-cyber-border bg-cyber-card/60 px-6 py-20 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-neon-magenta/40 bg-neon-magenta/10 text-neon-magenta">
                  {tab === 'tool' ? (
                    <Wrench className="h-7 w-7" />
                  ) : tab === 'tech' ? (
                    <Code className="h-7 w-7" />
                  ) : tab === 'lottery' ? (
                    <Gift className="h-7 w-7" />
                  ) : (
                    <Sparkles className="h-7 w-7" />
                  )}
                </div>
                <p className="font-orbitron text-lg font-bold text-cyber-foreground">
                  {search ? '没有找到相关内容' : `还没有${emptyLabel}`}
                </p>
                <p className="mt-2 font-mono text-[13px] text-cyber-muted-foreground">
                  {search ? '换个关键词试试，或清除搜索查看全部内容' : `点击上方「${publishLabel}」，成为第一个分享的人`}
                </p>
              </div>
            ) : (
              <ShareLayout initialLayout={layout}>
                {currentShares.map((share: any) => {
                  const isUserSubmitted = !share.toolId && share.submitToolName
                  const toolData = isUserSubmitted
                    ? {
                        id: null,
                        name: share.submitToolName,
                        slug: null,
                        shortDesc: share.submitToolDesc,
                        description: share.content,
                        websiteUrl: share.submitToolWebsite,
                        githubUrl: share.submitToolGithub,
                        logoUrl: share.submitToolLogo,
                        tags: null,
                        viewCount: 0,
                        category: share.submitToolCategory ? { name: share.submitToolCategory, slug: '' } : null,
                      }
                    : share.toolName
                      ? {
                          id: share.toolId,
                          name: share.toolName,
                          slug: share.toolSlug,
                          shortDesc: share.toolShortDesc,
                          description: share.toolDescription,
                          websiteUrl: share.toolWebsiteUrl,
                          githubUrl: share.toolGithubUrl || null,
                          logoUrl: share.toolLogoUrl,
                          tags: share.toolTags,
                          viewCount: share.toolViewCount || 0,
                          category: share.categoryName ? { name: share.categoryName, slug: share.categorySlug } : null,
                        }
                      : null

                  return (
                    <UserShareCard
                      key={share.id}
                      share={{
                        id: share.id,
                        content: share.content,
                        images: share.images,
                        video: share.video,
                        likes: share.likes,
                        viewCount: share.viewCount || 0,
                        status: share.status,
                        type: share.type,
                        tags: share.tags,
                        createdAt: share.createdAt,
                        pinnedUntil: share.pinnedUntil,
                        user: { id: share.userId, username: share.userName, avatarUrl: share.userAvatarUrl, role: share.userRole },
                        tool: toolData,
                        _count: { comments: Number(share.commentsCount || 0) },
                        lotteryPrize: share.lotteryPrize,
                        lotteryEndsAt: share.lotteryEndsAt,
                        lotteryWinnerCount: share.lotteryWinnerCount,
                        lotteryDrawnAt: share.lotteryDrawnAt,
                        lotteryEntryCount: share.lotteryEntryCount,
                        lotteryJoined: share.lotteryJoined,
                        lotteryWinners: share.lotteryWinners,
                      }}
                    />
                  )
                })}
              </ShareLayout>
            )}

            {/* 分页 */}
            {currentShares.length > 0 && totalPages > 1 && (
              <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="分页">
                {page > 1 ? (
                  <Link
                    href={buildPageUrl(page - 1)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-cyber-border bg-cyber-card px-3 font-mono text-[13px] text-cyber-foreground transition-colors hover:border-neon-green/50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    上一页
                  </Link>
                ) : (
                  <span className="inline-flex h-9 cursor-not-allowed items-center gap-1 rounded-xl border border-cyber-border/50 px-3 font-mono text-[13px] text-cyber-muted-foreground/50">
                    <ChevronLeft className="h-4 w-4" />
                    上一页
                  </span>
                )}

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                  .map((p, idx, arr) => (
                    <span key={p} className="inline-flex items-center gap-2">
                      {idx > 0 && arr[idx - 1] !== p - 1 && (
                        <span className="font-mono text-[13px] text-cyber-muted-foreground">…</span>
                      )}
                      {p === page ? (
                        <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-xl border border-neon-green/60 bg-neon-green/15 px-2 font-mono text-[13px] font-bold text-neon-green">
                          {p}
                        </span>
                      ) : (
                        <Link
                          href={buildPageUrl(p)}
                          className="inline-flex h-9 min-w-9 items-center justify-center rounded-xl border border-cyber-border bg-cyber-card px-2 font-mono text-[13px] text-cyber-foreground transition-colors hover:border-neon-green/50"
                        >
                          {p}
                        </Link>
                      )}
                    </span>
                  ))}

                {page < totalPages ? (
                  <Link
                    href={buildPageUrl(page + 1)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-cyber-border bg-cyber-card px-3 font-mono text-[13px] text-cyber-foreground transition-colors hover:border-neon-green/50"
                  >
                    下一页
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <span className="inline-flex h-9 cursor-not-allowed items-center gap-1 rounded-xl border border-cyber-border/50 px-3 font-mono text-[13px] text-cyber-muted-foreground/50">
                    下一页
                    <ChevronRight className="h-4 w-4" />
                  </span>
                )}
              </nav>
            )}
          </div>

          {/* 右侧边栏 */}
          <aside className="space-y-5">
            <SignInCard />

            {/* 热门话题 */}
            <Panel title="热门话题" icon={<TrendingUp className="h-4 w-4 text-neon-green" />}>
              <div className="flex flex-wrap gap-2">
                {popularTags.length > 0 ? (
                  popularTags.map((tag) => (
                    <Link
                      key={tag.name}
                      href={`/user-share?search=${encodeURIComponent(tag.name)}`}
                      className="rounded-full border border-cyber-border px-3 py-1 font-mono text-xs text-cyber-muted-foreground transition-colors hover:border-neon-green/60 hover:text-neon-green"
                    >
                      #{tag.name}
                      <span className="ml-1 text-[10px] text-cyber-muted-foreground/70">{tag.count}</span>
                    </Link>
                  ))
                ) : (
                  <span className="font-mono text-xs text-cyber-muted-foreground/70">
                    暂无热门话题，发布动态时添加标签即可出现
                  </span>
                )}
              </div>
            </Panel>

            {/* 推广 */}
            <Panel title="赞助推广">
              <div className="space-y-2">
                {SPONSORS.map((s) => (
                  <a
                    key={s.href}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-cyber-border/70 px-3 py-2.5 transition-colors hover:border-neon-cyan/50 hover:bg-neon-cyan/[0.04]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-cyber-foreground">
                      {s.title}
                      <span className="rounded-md bg-neon-cyan/10 px-1.5 py-0.5 text-[10px] font-normal text-neon-cyan/80">推广</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] leading-relaxed text-cyber-muted-foreground">{s.desc}</div>
                  </a>
                ))}
              </div>
            </Panel>

            {/* 加入交流群 */}
            <Panel title="加入交流群" icon={<Users className="h-4 w-4 text-neon-cyan" />}>
              <img
                src="/images/qq-group.jpg"
                alt="QQ交流群二维码"
                className="w-full rounded-xl border border-cyber-border"
              />
              <p className="mt-3 text-center font-mono">
                <span className="text-xs text-cyber-muted-foreground">群号 </span>
                <span className="text-sm font-bold text-neon-cyan">646576998</span>
              </p>
              <p className="mt-1 text-center font-mono text-[11px] text-cyber-muted-foreground">
                扫码或搜索群号加入
              </p>
            </Panel>

            {/* 社区公约 */}
            <Panel title="社区公约">
              <ul className="space-y-2 font-mono text-[13px] text-cyber-muted-foreground">
                <li className="flex items-start gap-2"><span className="text-neon-green">01.</span>分享真实、有价值的内容</li>
                <li className="flex items-start gap-2"><span className="text-neon-green">02.</span>尊重他人，友善交流</li>
                <li className="flex items-start gap-2"><span className="text-neon-green">03.</span>禁止发布垃圾信息和广告</li>
              </ul>
            </Panel>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  )
}

// 未登录时显示的登录提示页（高级版 v2）
function LoginPrompt() {
  return (
    <div className="min-h-screen bg-cyber-background flex flex-col relative overflow-hidden">
      {/* ===== 背景装饰层 ===== */}
      <div className="absolute inset-0 pointer-events-none">
        {/* 网格线 */}
        <div 
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: [
              'linear-gradient(rgba(var(--accent-cyan-rgb),0.5) 1px, transparent 1px)',
              'linear-gradient(90deg, rgba(var(--accent-cyan-rgb),0.5) 1px, transparent 1px)'
            ].join(', '),
            backgroundSize: '80px 80px',
            maskImage: 'radial-gradient(circle at center, black 30%, transparent 70%)',
            WebkitMaskImage: 'radial-gradient(circle at center, black 30%, transparent 70%)'
          }}
        />
        {/* 中心光晕 - 更柔和 */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(var(--accent-cyan-rgb),0.1) 0%, transparent 60%)' }}
        />
        {/* 角落装饰 */}
        <div className="absolute top-0 left-0 w-32 h-32 border-l border-t border-neon-cyan/20" />
        <div className="absolute top-0 right-0 w-32 h-32 border-r border-t border-neon-cyan/20" />
        <div className="absolute bottom-0 left-0 w-32 h-32 border-l border-b border-neon-magenta/20" />
        <div className="absolute bottom-0 right-0 w-32 h-32 border-r border-b border-neon-magenta/20" />
        
        {/* 细线装饰 */}
        <div className="absolute top-1/2 left-8 w-px h-24 bg-gradient-to-b from-transparent via-neon-cyan/30 to-transparent" />
        <div className="absolute top-1/2 right-8 w-px h-24 bg-gradient-to-b from-transparent via-neon-cyan/30 to-transparent" />
      </div>

      <Navbar />
      
      <div className="flex-1 flex items-center justify-center px-4 py-12 relative z-10">
        <div className="w-full max-w-sm text-center">
          
          {/* ===== 小型锁图标 + 徽章组合 ===== */}
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="w-12 h-12 flex items-center justify-center border border-neon-cyan/40 bg-neon-cyan/5"
              style={{ clipPath: 'polygon(0 4px, 4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px))' }}
            >
              <svg className="w-5 h-5 text-neon-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
            <div className="h-px w-8 bg-gradient-to-r from-neon-cyan/50 to-transparent" />
            <div className="px-3 py-1 border border-neon-cyan/30 bg-neon-cyan/5"
              style={{ clipPath: 'polygon(0 3px, 3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px))' }}
            >
              <span className="text-[10px] font-mono text-neon-cyan/70 tracking-[0.2em] uppercase">Members</span>
            </div>
          </div>

          {/* ===== 主标题 ===== */}
          <h1 className="text-2xl font-light text-cyber-foreground mb-1 tracking-wide">
            登录后<span className="font-semibold text-neon-cyan">解锁</span>社区分享
          </h1>
          
          {/* 分隔线 */}
          <div className="flex items-center justify-center gap-2 my-5">
            <div className="h-px w-12 bg-gradient-to-r from-transparent to-neon-cyan/40" />
            <div className="w-1 h-1 rounded-full bg-neon-cyan/50" />
            <div className="h-px w-12 bg-gradient-to-l from-transparent to-neon-cyan/40" />
          </div>

          {/* ===== 描述 ===== */}
          <p className="text-cyber-muted-foreground text-xs leading-relaxed mb-10 max-w-[260px] mx-auto">
            社区分享内容仅对注册用户开放
            <br />
            <span className="text-cyber-muted-foreground">解锁更多精彩 · 发现志同道合</span>
          </p>

          {/* ===== 按钮组 ===== */}
          <div className="space-y-2.5">
            <Link
              href="/login?redirect=/user-share"
              className="group relative block py-3 transition-all duration-300 hover:scale-[1.02]"
              style={{
                clipPath: 'polygon(0 5px, 5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px))',
                background: 'linear-gradient(135deg, rgba(var(--accent-cyan-rgb),0.25), rgba(var(--accent-cyan-rgb),0.08))',
                border: '1px solid rgba(var(--accent-cyan-rgb),0.4)'
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-neon-cyan/30 via-neon-cyan/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <span className="relative font-mono text-[13px] uppercase tracking-[0.25em] text-neon-cyan group-hover:text-cyber-foreground transition-colors duration-300">
                立即登录
              </span>
            </Link>
            
            <Link
              href="/"
              className="group block py-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-cyber-muted-foreground hover:text-neon-green transition-colors duration-200"
            >
              <span className="inline-flex items-center gap-1.5">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
                返回首页
              </span>
            </Link>
          </div>

        </div>
      </div>
      <Footer />
    </div>
  )
}
