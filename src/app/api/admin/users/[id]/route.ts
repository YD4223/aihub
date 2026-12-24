import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdmin } from '@/lib/auth'
import { recordBannedIdentity, removeBannedIdentity } from '@/lib/banned'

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

      const target = await prisma.$queryRaw<Array<any>>`
        SELECT id, username, email, "githubId", "githubUsername", role
        FROM users WHERE id = ${userId} LIMIT 1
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

      // 永久封禁写入邮箱/GitHub 黑名单，删除账号后仍阻止原邮箱重新注册；限时封禁则清掉旧黑名单
      if (!bannedUntil) {
        await recordBannedIdentity({
          email: target[0].email,
          githubId: target[0].githubId,
          githubUsername: target[0].githubUsername,
          username: target[0].username,
          reason: cleanReason,
          originalUserId: userId,
          bannedBy: auth.userId,
        })
      } else {
        await removeBannedIdentity({ email: target[0].email, githubId: target[0].githubId })
      }

      return NextResponse.json({
        success: true,
        message: bannedUntil
          ? `用户已封禁至 ${bannedUntil.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`
          : '用户已永久封禁'
      })
    } else {
      // 解封用户
      const target = await prisma.$queryRaw<Array<any>>`
        SELECT email, "githubId" FROM users WHERE id = ${userId} LIMIT 1
      `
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

      // 解除永久封禁时同步移出黑名单，允许重新登录/注册
      if (target.length) {
        await removeBannedIdentity({ email: target[0].email, githubId: target[0].githubId })
      }

      return NextResponse.json({ success: true, message: '用户已解封' })
    }
  } catch (error: any) {
    console.error('操作用户失败:', error)
    return NextResponse.json({ error: '操作失败: ' + error.message }, { status: 500 })
  }
}

// DELETE /api/admin/users/[id] - 删除永久封禁用户，保留邮箱/GitHub 黑名单
export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const userId = parseInt(params.id)
    if (!Number.isInteger(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 })
    }
    if (userId === auth.userId) {
      return NextResponse.json({ error: '不能删除自己' }, { status: 400 })
    }

    const rows = await prisma.$queryRaw<Array<any>>`
      SELECT id, username, email, "githubId", "githubUsername", role, status, "bannedUntil", "bannedReason"
      FROM users WHERE id = ${userId} LIMIT 1
    `
    if (!rows.length) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 })
    }
    const user = rows[0]
    if (user.role === 'ADMIN') {
      return NextResponse.json({ error: '不能删除管理员账号' }, { status: 400 })
    }
    if (user.status !== 'banned') {
      return NextResponse.json({ error: '只能删除已封禁的用户，请先封禁' }, { status: 400 })
    }
    if (user.bannedUntil) {
      return NextResponse.json({ error: '只能删除永久封禁的用户' }, { status: 400 })
    }

    // 涉及多张表清理，放宽交互式事务默认 5s 超时（跨区数据库往返较慢时会被误判超时）
    await prisma.$transaction(async (tx) => {
      // 1. 先固化黑名单（删除后仍阻止同邮箱 / 同 GitHub 账号重新注册）
      await recordBannedIdentity({
        email: user.email,
        githubId: user.githubId,
        githubUsername: user.githubUsername,
        username: user.username,
        reason: user.bannedReason || '永久封禁',
        originalUserId: user.id,
        bannedBy: auth.userId,
      }, tx)

      // 2. 清理用户发布的分享及其评论/收藏
      const shareRows = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT id FROM shares WHERE "userId" = ${userId}
      `
      const shareIds = shareRows.map(s => s.id)
      if (shareIds.length > 0) {
        await tx.$executeRawUnsafe('DELETE FROM share_comments WHERE "shareId" = ANY($1::int[])', shareIds)
        await tx.$executeRawUnsafe('DELETE FROM user_favorite_shares WHERE share_id = ANY($1::int[])', shareIds)
        await tx.$executeRawUnsafe(`DELETE FROM reports WHERE LOWER(type) IN ('share', 'tool_share') AND "targetId" = ANY($1::int[])`, shareIds)
        await tx.$executeRawUnsafe('DELETE FROM shares WHERE id = ANY($1::int[])', shareIds)
      }

      // 3. 清理用户自身产生的所有数据（按外键依赖顺序）
      await tx.$executeRawUnsafe('DELETE FROM share_comments WHERE "userId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM comments WHERE "userId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_favorite_tools WHERE user_id = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_like_tools WHERE user_id = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_favorite_shares WHERE user_id = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_pets WHERE "userId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM pet_task_progress WHERE "userId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_daily_limits WHERE "userId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_visit_streaks WHERE "userId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM view_records WHERE "userId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM ai_interactions WHERE "aiUserId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM follows WHERE "followerId" = $1 OR "followingId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM notifications WHERE "userId" = $1 OR "relatedUserId" = $1', userId)
      await tx.$executeRawUnsafe('UPDATE reports SET "reporterId" = NULL WHERE "reporterId" = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_achievements WHERE user_id = $1', userId)
      await tx.$executeRawUnsafe('DELETE FROM user_sign_ins WHERE "userId" = $1', userId)

      const deleted = await tx.$executeRaw`DELETE FROM users WHERE id = ${userId}`
      if (deleted === 0) throw new Error('DELETE_NO_ROW')
    }, { maxWait: 10000, timeout: 30000 })

    return NextResponse.json({
      success: true,
      message: '用户已删除，邮箱已保留在永久封禁名单，无法重新注册',
    })
  } catch (error: any) {
    console.error('删除用户失败:', error)
    return NextResponse.json({ error: '删除失败: ' + (error?.message || '请稍后重试') }, { status: 500 })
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
