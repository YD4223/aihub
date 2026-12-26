import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

const CACHE_HEADER = 'public, max-age=120, s-maxage=300, stale-while-revalidate=1200'

/** 开源项目列表（供 /opensource 静态页在客户端切换分类/排序时按需获取） */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const lang = (searchParams.get('lang') || '').trim().slice(0, 80) || null
    const sortRaw = searchParams.get('sort') || ''

    const orderBy =
      sortRaw === 'newest' ? { createdAt: 'desc' as const }
      : sortRaw === 'upvotes' ? { upvotes: 'desc' as const }
      : { stars: 'desc' as const }

    const where: any = { isActive: true, isOpenSource: true }
    if (lang) where.category = { slug: lang }

    const tools = await prisma.tool.findMany({
      where,
      orderBy,
      take: 50,
      select: {
        id: true,
        name: true,
        slug: true,
        shortDesc: true,
        tags: true,
        stars: true,
        githubUrl: true,
        websiteUrl: true,
        category: { select: { name: true, slug: true } },
      },
    })

    return NextResponse.json({ tools }, { headers: { 'Cache-Control': CACHE_HEADER } })
  } catch (error) {
    console.error('获取开源项目失败:', error)
    return NextResponse.json({ error: '获取开源项目失败' }, { status: 500 })
  }
}
