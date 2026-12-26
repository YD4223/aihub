import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import LeaderboardClient, {
  type LeaderboardData,
  type LeaderboardShare,
  type LeaderboardUser,
  type LeaderboardTrending,
} from './LeaderboardClient'

export const metadata: Metadata = {
  title: '动态排行榜 | AI Hub',
  description: '查看AI Hub社区的热门分享、热门工具、活跃用户排行榜，发现最新最热的内容。',
}

// 静态页 + ISR：三份榜单在构建期/后台再生时一次取好，切换 Tab 纯客户端、零请求
export const revalidate = 14400

type TabKey = keyof LeaderboardData

async function getLeaderboard(type: TabKey, limit = 20): Promise<any[]> {
  try {
    if (type === 'users') {
      const users = await prisma.$queryRawUnsafe<any[]>(`
        SELECT u.id, u.username, u."avatarUrl", u."createdAt" as "joinDate",
          COUNT(DISTINCT s.id) as "shareCount",
          COALESCE(SUM(s.likes), 0) as "totalLikes",
          (SELECT COUNT(*) FROM share_comments sc WHERE sc."userId" = u.id AND sc.status = 'approved') as "commentCount"
        FROM users u
        LEFT JOIN shares s ON s."userId" = u.id AND s.status = 'approved'
        WHERE u.role != 'BANNED'
        GROUP BY u.id
        HAVING COUNT(DISTINCT s.id) > 0
        ORDER BY "shareCount" DESC, "totalLikes" DESC
        LIMIT ${limit}
      `)
      return (users as any[]).map((u: any): LeaderboardUser => ({
        id: Number(u.id),
        username: u.username || '',
        avatarUrl: u.avatarUrl ?? null,
        joinDate: u.joinDate instanceof Date ? u.joinDate.toISOString() : String(u.joinDate || ''),
        shareCount: Number(u.shareCount || 0),
        totalLikes: Number(u.totalLikes || 0),
        commentCount: Number(u.commentCount || 0),
      }))
    }

    if (type === 'trending') {
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
      const dateStr = sevenDaysAgo.toISOString().split('T')[0]

      const trending = await prisma.$queryRawUnsafe<any[]>(`
        SELECT t.id, t.name, t.slug, t."viewCount", t.stars, t.upvotes,
          t."shortDesc",
          COALESCE(h1."viewCount", 0) as "todayViews",
          h7."viewCount" as "weekAgoViews",
          c.name as "categoryName"
        FROM tools t
        LEFT JOIN categories c ON t."categoryId" = c.id
        LEFT JOIN LATERAL (
          SELECT "viewCount" FROM tool_trend_histories
          WHERE "toolId" = t.id AND date = CURRENT_DATE::text
          ORDER BY date DESC LIMIT 1
        ) h1 ON true
        LEFT JOIN LATERAL (
          SELECT "viewCount" FROM tool_trend_histories
          WHERE "toolId" = t.id AND date = $1
          ORDER BY date DESC LIMIT 1
        ) h7 ON true
        WHERE t.status = 'approved' AND t."isActive" = true
          AND h1."viewCount" IS NOT NULL
        ORDER BY
          CASE WHEN h7."viewCount" IS NOT NULL AND h7."viewCount" > 0
            THEN (h1."viewCount" - h7."viewCount")::float / h7."viewCount"
            ELSE 0
          END DESC,
          t."viewCount" DESC
        LIMIT ${limit}
      `, dateStr)
      return (trending as any[]).map((t: any): LeaderboardTrending => ({
        id: Number(t.id),
        name: t.name,
        slug: t.slug,
        viewCount: Number(t.viewCount || 0),
        stars: Number(t.stars || 0),
        upvotes: Number(t.upvotes || 0),
        shortDesc: t.shortDesc ?? null,
        todayViews: Number(t.todayViews || 0),
        weekAgoViews: t.weekAgoViews === null || t.weekAgoViews === undefined ? null : Number(t.weekAgoViews),
        categoryName: t.categoryName ?? null,
      }))
    }

    // 默认：热门分享
    const shares = await prisma.$queryRawUnsafe<any[]>(`
      SELECT s.id, s.content, s.likes, s.type, s."createdAt",
        s."viewCount",
        u.id as "userId", u.username as "userName", u."avatarUrl" as "userAvatarUrl",
        t.name as "toolName", t.slug as "toolSlug", t."shortDesc" as "toolShortDesc",
        (SELECT COUNT(*) FROM share_comments sc WHERE sc."shareId" = s.id AND (sc.status IS NULL OR sc.status = 'approved')) as "commentsCount"
      FROM shares s
      LEFT JOIN users u ON s."userId" = u.id
      LEFT JOIN tools t ON s."toolId" = t.id
      WHERE s.status = 'approved'
      ORDER BY s.likes DESC, s."createdAt" DESC
      LIMIT ${limit}
    `)

    return (shares as any[]).map((s: any): LeaderboardShare => ({
      id: Number(s.id),
      content: s.content || '',
      likes: Number(s.likes || 0),
      viewCount: Number(s.viewCount || 0),
      type: s.type || '',
      createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : String(s.createdAt || ''),
      commentsCount: Number(s.commentsCount || 0),
      user: {
        id: s.userId === null || s.userId === undefined ? null : Number(s.userId),
        username: s.userName ?? null,
        avatarUrl: s.userAvatarUrl ?? null,
      },
      tool: s.toolName ? {
        name: s.toolName,
        slug: s.toolSlug,
        shortDesc: s.toolShortDesc ?? null,
      } : null,
    }))
  } catch (error: any) {
    console.error(`获取排行榜(${type})失败:`, error)
    return []
  }
}

export default async function LeaderboardPage() {
  const [shares, users, trending] = await Promise.all([
    getLeaderboard('shares'),
    getLeaderboard('users'),
    getLeaderboard('trending'),
  ])

  const data: LeaderboardData = { shares, users, trending }

  return (
    <div className="min-h-screen bg-cyber-background">
      <Navbar />

      {/* Hero */}
      <section className="relative pt-24 pb-12 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-neon-green/5 via-transparent to-transparent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-orbitron font-bold text-cyber-foreground uppercase tracking-wider mb-4">
              <span className="text-neon-magenta">{'>'}</span> 动态排行榜
            </h1>
            <p className="text-cyber-muted-foreground font-mono text-sm max-w-2xl mx-auto">
              实时统计社区数据，发现最受欢迎的工具、最活跃的分享和用户
            </p>
          </div>
        </div>
      </section>

      <LeaderboardClient data={data} renderedAt={new Date().toISOString()} />

      <Footer />
    </div>
  )
}
