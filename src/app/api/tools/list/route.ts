import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

const CACHE_HEADER = 'public, max-age=60, s-maxage=120, stale-while-revalidate=600'

/**
 * 工具列表（供 /tools 静态页在客户端筛选/搜索/分页时增量获取）
 * 查询语义与原 /tools 服务端渲染完全一致：
 * - 无 search：分类 / 开源来源 / 排序（stars|newest|upvotes）+ 分页
 * - 有 search：多关键词匹配（name/shortDesc/tags/description）+ 相关性排序
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    const category = (searchParams.get('category') || '').trim().slice(0, 80) || null
    const sourceRaw = searchParams.get('source') || ''
    const source = sourceRaw === 'opensource' || sourceRaw === 'closedsource' ? sourceRaw : null
    const sortRaw = searchParams.get('sort') || ''
    const sort = ['stars', 'newest', 'upvotes'].includes(sortRaw) ? sortRaw : null
    const search = (searchParams.get('search') || '').trim().slice(0, 100)

    let page = parseInt(searchParams.get('page') || '1', 10)
    if (!Number.isFinite(page) || page < 1) page = 1
    if (page > 10000) page = 10000

    let limit = parseInt(searchParams.get('limit') || '12', 10)
    if (!Number.isFinite(limit) || limit < 1) limit = 12
    if (limit > 48) limit = 48

    const offset = (page - 1) * limit
    let total = 0
    let tools: any[] = []

    if (search) {
      // 与原页面一致：按关键词相关性排序（参数化查询，防注入）
      const keywords = search.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)

      const keywordConditions = keywords.map((k) => {
        const p = `%${k}%`
        return Prisma.sql`(
          LOWER(t.name) LIKE ${p}
          OR LOWER(t."shortDesc") LIKE ${p}
          OR LOWER(t.tags) LIKE ${p}
          OR LOWER(t.description) LIKE ${p}
        )`
      })
      const keywordWhere = Prisma.join(keywordConditions, ' AND ')
      const categoryWhere = category ? Prisma.sql`AND c.slug = ${category}` : Prisma.empty
      const sourceWhere =
        source === 'opensource'
          ? Prisma.sql`AND t."isOpenSource" = true`
          : source === 'closedsource'
            ? Prisma.sql`AND t."isOpenSource" = false`
            : Prisma.empty

      const countRows = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
        SELECT COUNT(*) as count FROM tools t
        LEFT JOIN categories c ON t."categoryId" = c.id
        WHERE t.status = 'approved' AND t."isActive" = true
          AND (${keywordWhere})
          ${categoryWhere}
          ${sourceWhere}
      `)
      total = Number(countRows[0]?.count || 0)

      const scoreExpr = Prisma.join(
        keywords.map((k) => Prisma.sql`CASE
          WHEN LOWER(t.name) = ${k} THEN 100
          WHEN LOWER(t.name) LIKE ${k + '%'} THEN 80
          WHEN LOWER(t.name) LIKE ${'%' + k + '%'} THEN 60
          WHEN LOWER(t.tags) LIKE ${'%' + k + '%'} THEN 40
          WHEN LOWER(t."shortDesc") LIKE ${'%' + k + '%'} THEN 30
          WHEN LOWER(t.description) LIKE ${'%' + k + '%'} THEN 20
          ELSE 0 END`),
        ' + '
      )

      const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
        SELECT
          t.id, t.name, t.slug, t."shortDesc", t."logoUrl", t.stars, t."viewCount",
          t."websiteUrl", t."githubUrl", t."pricingType", t."isOpenSource", t.tags,
          (SELECT COUNT(*) FROM user_like_tools WHERE tool_id = t.id) as "likeCount",
          c.name as "categoryName", c.slug as "categorySlug",
          (${scoreExpr}) as "relevanceScore"
        FROM tools t
        LEFT JOIN categories c ON t."categoryId" = c.id
        WHERE t.status = 'approved' AND t."isActive" = true
          AND (${keywordWhere})
          ${categoryWhere}
          ${sourceWhere}
        ORDER BY "relevanceScore" DESC, t.stars DESC
        LIMIT ${limit} OFFSET ${offset}
      `)

      tools = rows.map((t) => ({
        id: Number(t.id),
        name: t.name,
        slug: t.slug,
        shortDesc: t.shortDesc ?? null,
        logoUrl: t.logoUrl ?? null,
        stars: Number(t.stars || 0),
        upvotes: Number(t.likeCount || 0),
        viewCount: Number(t.viewCount || 0),
        websiteUrl: t.websiteUrl ?? null,
        githubUrl: t.githubUrl ?? null,
        pricingType: t.pricingType,
        isOpenSource: Boolean(t.isOpenSource),
        tags: t.tags ?? null,
        category: t.categoryName ? { name: t.categoryName, slug: t.categorySlug } : null,
      }))
    } else {
      const where: Prisma.ToolWhereInput = { status: 'approved', isActive: true }
      if (category) where.category = { slug: category }
      if (source === 'opensource') where.isOpenSource = true
      else if (source === 'closedsource') where.isOpenSource = false

      const orderBy: Prisma.ToolOrderByWithRelationInput =
        sort === 'newest' ? { createdAt: 'desc' } : sort === 'upvotes' ? { upvotes: 'desc' } : { stars: 'desc' }

      const [count, list] = await Promise.all([
        prisma.tool.count({ where }),
        prisma.tool.findMany({
          where,
          include: { category: true },
          orderBy,
          skip: offset,
          take: limit,
        }),
      ])
      total = count

      let likeMap = new Map<number, number>()
      if (list.length > 0) {
        const ids = list.map((t) => t.id)
        const likeCounts = await prisma.$queryRaw<Array<{ tool_id: number; count: number }>>(Prisma.sql`
          SELECT tool_id, COUNT(*)::int as count FROM user_like_tools
          WHERE tool_id IN (${Prisma.join(ids)})
          GROUP BY tool_id
        `)
        likeMap = new Map(likeCounts.map((l) => [Number(l.tool_id), Number(l.count)]))
      }

      tools = list.map((t: any) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        shortDesc: t.shortDesc ?? null,
        logoUrl: t.logoUrl ?? null,
        stars: Number(t.stars || 0),
        upvotes: likeMap.get(t.id) || 0,
        viewCount: Number(t.viewCount || 0),
        websiteUrl: t.websiteUrl ?? null,
        githubUrl: t.githubUrl ?? null,
        pricingType: t.pricingType,
        isOpenSource: Boolean(t.isOpenSource),
        tags: t.tags ?? null,
        category: t.category ? { name: t.category.name, slug: t.category.slug } : null,
      }))
    }

    return NextResponse.json(
      {
        tools,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      { headers: { 'Cache-Control': CACHE_HEADER } }
    )
  } catch (error) {
    console.error('获取工具列表失败:', error)
    return NextResponse.json({ error: '获取工具列表失败' }, { status: 500 })
  }
}
