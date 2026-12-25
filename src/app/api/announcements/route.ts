import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// GET /api/announcements - 获取所有启用的公告
export async function GET() {
  try {
    const announcements = await prisma.announcement.findMany({
      where: { enabled: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, text: true, type: true },
    })
    // 公告是公共数据，CDN 缓存 2 分钟 + 后台异步刷新，绝大多数请求不落到函数
    return NextResponse.json({ announcements }, {
      headers: {
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600',
      },
    })
  } catch (error: any) {
    console.error('[Announcements] 获取失败:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
