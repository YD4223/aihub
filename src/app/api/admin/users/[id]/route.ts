import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdmin } from '@/lib/auth'

// PATCH /api/admin/users/[id] - 封禁/解封用户
export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  // 鉴权
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const userId = parseInt(params.id)
    if (!Number.isInteger(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 })
    }
    const body = await request.json()
    const { action, reason, duration } = body

    if (!action || !['ban', 'unban'].includes(action)) {
      return NextResponse.json({ error: '无效的操作' }, { status: 400 })
    }

    if (action === 'ban') {
      // 封禁用户
      const cleanReason = typeof reason === 'string' ? reason.trim() : ''
      if (!cleanReason) {
        return NextResponse.json({ error: '封禁原因不能为空' }, { status: 400 })
      }
      if (cleanReason.length > 200) {
        return NextResponse.json({ error: '封禁原因不能超过 200 字' }, { status: 400 })
      }
      if (userId === auth.userId) {
        return NextResponse.json({ error: '不能封禁自己' }, { status: 400 })
      }

      const target = await prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM users WHERE id = ${userId} LIMIT 1
      `
      if (!target.length) {
        return NextResponse.json({ error: '用户不存在' }, { status: 404 })
      }
      if (target[0].role === 'ADMIN') {
        return NextResponse.json({ error: '不能封禁管理员账号' }, { status: 400 })
      }

      const DURATION_MS: Record<string, number> = {
        '1d': 1, '3d': 3, '7d': 7, '30d': 30, '90d': 90, '365d': 365,
      }
      const DAY = 24 * 60 * 60 * 1000
      let bannedUntil: Date | null = null
      if (duration && duration !== 'permanent') {
        const days = DURATION_MS[duration]
        if (!days) {
          return NextResponse.json({ error: '无效的封禁时长' }, { status: 400 })
        }
        bannedUntil = new Date(Date.now() + days * DAY)
      }

      // 显式 CAST：Prisma 通过参数绑定传时间/数字时会按 text 推断，直接写 timestamp/int 列会报 42804
      const affected = await prisma.$executeRaw`
        UPDATE users
        SET
          status = 'banned',
          "bannedAt" = NOW(),
          "bannedUntil" = CAST(${bannedUntil ? bannedUntil.toISOString() : null} AS timestamp),
          "bannedReason" = ${cleanReason},
          "bannedBy" = CAST(${auth.userId} AS integer),
          "updatedAt" = NOW()
        WHERE id = ${userId}
      `

      if (affected === 0) {
        return NextResponse.json({ error: '用户不存在' }, { status: 404 })
      }

      return NextResponse.json({
        success: true,
        message: bannedUntil
          ? `用户已封禁至 ${bannedUntil.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`
          : '用户已永久封禁'
      })
    } else {
      // 解封用户
      const affected = await prisma.$executeRaw`
        UPDATE users
        SET
          status = 'active',
          "bannedAt" = NULL,
          "bannedUntil" = NULL,
          "bannedReason" = NULL,
          "bannedBy" = NULL,
          "updatedAt" = NOW()
        WHERE id = ${userId}
      `

      if (affected === 0) {
        return NextResponse.json({ error: '用户不存在' }, { status: 404 })
      }

      return NextResponse.json({ success: true, message: '用户已解封' })
    }
  } catch (error: any) {
    console.error('操作用户失败:', error)
    return NextResponse.json({ error: '操作失败: ' + error.message }, { status: 500 })
  }
}

// GET /api/admin/users/[id] - 获取用户详情
export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  // 鉴权
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const userId = parseInt(params.id)

    const user = await prisma.$queryRaw`
      SELECT 
        id, username, email, "avatarUrl", bio, location, website,
        role, status, "bannedAt", "bannedUntil", "bannedReason", "bannedBy",
        "createdAt", "updatedAt"
      FROM users
      WHERE id = ${userId}
      LIMIT 1
    `

    if (!Array.isArray(user) || user.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 })
    }

    // 获取用户统计数据（转 Number 防止 BigInt 序列化问题）
    const statsRaw = await prisma.$queryRaw`
      SELECT 
        (SELECT COUNT(*) FROM shares WHERE "userId" = ${userId}) as "sharesCount",
        (SELECT COUNT(*) FROM comments WHERE "userId" = ${userId}) as "commentsCount",
        (SELECT COUNT(*) FROM share_comments WHERE "userId" = ${userId}) as "shareCommentsCount"
    `
    const statsRow = (statsRaw as any[])[0] || {}
    const stats = {
      sharesCount: Number(statsRow.sharesCount || 0),
      commentsCount: Number(statsRow.commentsCount || 0),
      shareCommentsCount: Number(statsRow.shareCommentsCount || 0),
    }

    return NextResponse.json({
      user: user[0],
      stats
    })
  } catch (error: any) {
    console.error('获取用户详情失败:', error)
    return NextResponse.json({ error: '获取失败: ' + error.message }, { status: 500 })
  }
}
