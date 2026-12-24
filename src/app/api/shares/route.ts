import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { uploadImage, parseBase64Image, isR2Configured } from '@/lib/r2'
import sanitizeHtml from 'sanitize-html'
import { requireUser } from '@/lib/auth'
import { verifySubmissionGuard } from '@/lib/anti-bot'

// GET /api/shares?type=tool|life|tech_share|qa_help&toolId=&sort=new|hot&page=1&limit=10&search=
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const type = searchParams.get('type') || 'tool'
  const toolId = searchParams.get('toolId')
  const sort = searchParams.get('sort') || 'new'
  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '24')
  const search = searchParams.get('search') || ''
  const skip = (page - 1) * limit

  try {
    let whereClause = "WHERE s.status = 'approved'"
    // 按类型筛选
    if (type === 'tool') {
      whereClause += ` AND s.type = 'tool'`
    } else if (type === 'life') {
      whereClause += ` AND s.type = 'life'`
    } else if (type === 'tech_share') {
      whereClause += ` AND s.type = 'tech_share'`
    } else if (type === 'qa_help') {
      whereClause += ` AND s.type = 'qa_help'`
    }
    if (toolId) {
      whereClause += ` AND s."toolId" = ${parseInt(toolId)}`
    }
    if (search) {
      whereClause += ` AND (LOWER(s.content) LIKE '%' || $1 || '%' OR LOWER(u.username) LIKE '%' || $1 || '%' OR LOWER(t.name) LIKE '%' || $1 || '%')`
    }

    const orderBy = sort === 'hot' ? 's.likes DESC, s."createdAt" DESC' : 's."createdAt" DESC'
    const params: any[] = search ? [search] : []

    // 获取分享列表 - 使用子查询避免GROUP BY问题
    const shares = await prisma.$queryRawUnsafe(`
      SELECT 
        s.id, s.content, s.images, s.video, s.likes, s.status, s.type, s."createdAt", s."userId", s.tags,
        s."toolId", s."submitToolName", s."submitToolWebsite", s."submitToolDesc",
        s."submitToolCategory", s."submitToolPricing", s."submitToolGithub", s."submitToolLogo",
        u.username as "userName",
        u."avatarUrl" as "userAvatarUrl",
        t.name as "toolName",
        t.slug as "toolSlug",
        t."shortDesc" as "toolShortDesc",
        t.description as "toolDescription",
        t."websiteUrl" as "toolWebsiteUrl",
        t."githubUrl" as "toolGithubUrl",
        t.tags as "toolTags",
        c.name as "categoryName",
        c.slug as "categorySlug",
        (SELECT COUNT(*) FROM share_comments sc WHERE sc."shareId" = s.id AND (sc.status IS NULL OR sc.status = 'approved')) as "commentsCount"
      FROM shares s
      LEFT JOIN users u ON s."userId" = u.id
      LEFT JOIN tools t ON s."toolId" = t.id
      LEFT JOIN categories c ON t."categoryId" = c.id
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ${limit} OFFSET ${skip}
    `)

    // 格式化数据
    const formattedShares = (shares as any[]).map(s => ({
      id: s.id,
      content: s.content,
      images: s.images ? JSON.parse(s.images) : null,
      video: s.video,
      likes: s.likes,
      status: s.status,
      type: s.type,
      tags: s.tags,
      createdAt: s.createdAt,
      user: {
        id: s.userId,
        username: s.userName,
        avatarUrl: s.userAvatarUrl
      },
      // 优先使用用户提交的工具信息，如果没有则使用关联的工具信息
      tool: s.toolId ? {
        id: s.toolId,
        name: s.toolName,
        slug: s.toolSlug,
        shortDesc: s.toolShortDesc,
        description: s.toolDescription,
        websiteUrl: s.toolWebsiteUrl,
        githubUrl: s.toolGithubUrl || null,
        tags: s.toolTags,
        category: s.categoryName ? {
          name: s.categoryName,
          slug: s.categorySlug
        } : null
      } : (s.submitToolName ? {
        id: null,
        name: s.submitToolName,
        slug: null,
        shortDesc: s.submitToolDesc,
        description: s.submitToolDesc,
        websiteUrl: s.submitToolWebsite,
        githubUrl: s.submitToolGithub || null,
        logoUrl: s.submitToolLogo || null,
        tags: null,
        category: s.submitToolCategory ? {
          name: s.submitToolCategory,
          slug: ''
        } : null
      } : null),
      _count: {
        comments: Number(s.commentsCount || 0)
      }
    }), ...params)

    // 获取总数
    const totalResult = await prisma.$queryRawUnsafe(`
      SELECT COUNT(*) as count FROM shares s
      LEFT JOIN users u ON s."userId" = u.id
      LEFT JOIN tools t ON s."toolId" = t.id
      ${whereClause}
    `, ...params)
    const total = Number((totalResult as any)[0].count)

    return NextResponse.json({
      shares: formattedShares,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    })
  } catch (error: any) {
    console.error('获取分享失败:', error)
    return NextResponse.json({ error: '获取失败: ' + error.message }, { status: 500 })
  }
}

// POST /api/shares  发布分享（需要登录）
export async function POST(request: NextRequest) {
  try {
    // 会话归属校验：必须登录，发布者身份以会话为准（防冒名发帖 / 冒用管理员身份免审）
    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth

    const contentType = request.headers.get('content-type') || ''
    let type: string, content: string, toolId: string | null, images: string[] | null, userId: string, video: string | null = null, tags: string | null = null
    
    if (contentType.includes('multipart/form-data')) {
      // 处理视频上传
      const formData = await request.formData()

      // 防机器人（FormData 路径）
      const guardError = await verifySubmissionGuard(request, {
        _hp: formData.get('_hp'),
        _ts: formData.get('_ts'),
        turnstileToken: formData.get('turnstileToken'),
      })
      if (guardError) return guardError

      type = formData.get('type') as string
      content = formData.get('content') as string
      toolId = formData.get('toolId') as string
      userId = formData.get('userId') as string
      tags = formData.get('tags') as string || null
      const videoFile = formData.get('video') as File
      
      if (videoFile) {
        // 视频校验
        const MAX_VIDEO_SIZE = 100 * 1024 * 1024 // 100MB
        const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/x-m4v']
        
        if (!ALLOWED_VIDEO_TYPES.includes(videoFile.type)) {
          return NextResponse.json({ error: '仅支持 MP4、MOV、M4V 格式的视频' }, { status: 400 })
        }
        
        if (videoFile.size > MAX_VIDEO_SIZE) {
          return NextResponse.json({ error: '视频大小不能超过 100MB' }, { status: 400 })
        }
        
        // 将视频转为 base64（实际项目应该上传到 OSS/CDN）
        const bytes = await videoFile.arrayBuffer()
        const base64 = Buffer.from(bytes).toString('base64')
        video = `data:${videoFile.type};base64,${base64}`
      }
      images = null
    } else {
      // 处理 JSON 请求（图片上传）
      const body = await request.json()

      // 防机器人（JSON 路径）
      const guardError = await verifySubmissionGuard(request, body)
      if (guardError) return guardError

      type = body.type
      content = body.content
      toolId = body.toolId
      images = body.images
      userId = body.userId
      video = null
      tags = body.tags || null
    }

    // 发布者身份一律以会话为准（忽略客户端传入的 userId）
    userId = String(auth.userId)

    if (!content?.trim()) {
      return NextResponse.json({ error: '内容不能为空' }, { status: 400 })
    }
    content = sanitizeHtml(content.trim(), { allowedTags: [], allowedAttributes: {} })
    // 工具圈分享必须关联工具
    if (type === 'tool' && !toolId) {
      return NextResponse.json({ error: '请关联一个工具' }, { status: 400 })
    }

    // 使用原始 SQL 创建分享
    // 站长发布自动通过，并自动置顶24小时
    let shareStatus = 'pending'
    const poster = await prisma.user.findUnique({ where: { id: parseInt(userId) }, select: { role: true } })
    const isAdmin = poster?.role === 'ADMIN'
    if (isAdmin) shareStatus = 'approved'

    // 防垃圾广告：普通用户每 24 小时最多发布 10 条分享
    if (!isAdmin) {
      const recentCount = await prisma.$queryRawUnsafe<Array<{ count: number }>>(
        `SELECT COUNT(*)::int AS count FROM shares WHERE "userId" = $1::int AND "createdAt" >= NOW() - INTERVAL '24 hours'`,
        auth.userId
      )
      if (Number(recentCount?.[0]?.count || 0) >= 10) {
        return NextResponse.json(
          { error: '今日发布次数已达上限（每天10次），请明天再试' },
          { status: 429 }
        )
      }
    }
    
    // 将 base64 图片上传到 R2，只存 URL 在数据库
    if (images && Array.isArray(images) && isR2Configured()) {
      const uploadedUrls: string[] = []
      for (let i = 0; i < images.length; i++) {
        const img = images[i]
        if (typeof img === 'string' && img.startsWith('data:image/')) {
          try {
            const parsed = parseBase64Image(img)
            if (parsed) {
              const key = `shares/${Date.now()}-${i}.${parsed.mimeType.split('/')[1]}`
              const url = await uploadImage(key, parsed.buffer, parsed.mimeType)
              uploadedUrls.push(url)
              continue
            }
          } catch (e) {
            console.error('R2上传失败:', e)
          }
        }
        uploadedUrls.push(img)
      }
      images = uploadedUrls
    }

    const imagesJson = images ? JSON.stringify(images) : null
    const shareType = type || 'tool'
    const toolIdValue = toolId ? parseInt(toolId) : null
    const userIdInt = parseInt(userId)
    
    let result
    if (isAdmin) {
      result = await prisma.$queryRawUnsafe(
        `INSERT INTO shares (type, content, "toolId", "userId", images, video, tags, status, "pinnedUntil", likes, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW() + INTERVAL '24 hours', 0, NOW(), NOW())
         RETURNING *`,
        shareType, content.trim(), toolIdValue, userIdInt, imagesJson, video, tags, shareStatus
      )
    } else {
      result = await prisma.$queryRaw`
        INSERT INTO shares (type, content, "toolId", "userId", images, video, tags, status, likes, "createdAt", "updatedAt")
        VALUES (${shareType}, ${content.trim()}, ${toolIdValue}, ${parseInt(userId)}, ${imagesJson}, ${video}, ${tags}, ${shareStatus}, 0, NOW(), NOW())
        RETURNING *
      `
    }
    const share = (result as any[])[0]

    // 获取关联数据
    const shareWithData = await prisma.$queryRaw`
      SELECT 
        s.*,
        u.username as "userName",
        u."avatarUrl" as "userAvatarUrl",
        t.name as "toolName",
        t.slug as "toolSlug",
        t."shortDesc" as "toolShortDesc",
        t.description as "toolDescription",
        t."websiteUrl" as "toolWebsiteUrl",
        c.name as "categoryName",
        c.slug as "categorySlug"
      FROM shares s
      LEFT JOIN users u ON s."userId" = u.id
      LEFT JOIN tools t ON s."toolId" = t.id
      LEFT JOIN categories c ON t."categoryId" = c.id
      WHERE s.id = ${share.id}
    `

    const formattedShare = {
      ...share,
      user: {
        id: share.userId,
        username: (shareWithData as any[])[0]?.userName,
        avatarUrl: (shareWithData as any[])[0]?.userAvatarUrl
      },
      tool: {
        id: share.toolId,
        name: (shareWithData as any[])[0]?.toolName,
        slug: (shareWithData as any[])[0]?.toolSlug,
        shortDesc: (shareWithData as any[])[0]?.toolShortDesc,
        description: (shareWithData as any[])[0]?.toolDescription,
        websiteUrl: (shareWithData as any[])[0]?.toolWebsiteUrl,
        category: (shareWithData as any[])[0]?.categoryName ? {
          name: (shareWithData as any[])[0]?.categoryName,
          slug: (shareWithData as any[])[0]?.categorySlug
        } : null
      }
    }

    return NextResponse.json({ share: formattedShare }, { status: 201 })
  } catch (error: any) {
    console.error('发布分享失败:', error)
    return NextResponse.json({ error: '发布失败: ' + error.message }, { status: 500 })
  }
}