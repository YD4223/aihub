import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ALL_ACHIEVEMENTS } from '@/lib/achievements'
import { checkAndUnlock } from '@/lib/check-achievements'

// GET /api/user/achievements?userId=X
// 批量：GET /api/user/achievements?ids=1,2,3 → { counts: { "1": 5, "2": 3 } }
// 分享列表每张卡都查作者成就数，合并为一次请求可大幅减少函数调用
export async function GET(request: NextRequest) {
  const idsParam = request.nextUrl.searchParams.get('ids')
  if (idsParam !== null) {
    const ids = Array.from(new Set(
      idsParam.split(',').map((v) => parseInt(v, 10)).filter((n) => Number.isFinite(n) && n > 0)
    )).slice(0, 30)
    if (ids.length === 0) return NextResponse.json({ counts: {} })
    try {
      await Promise.all(ids.map((uid) => checkAndUnlock(uid).catch(() => {})))
      const rows = await prisma.$queryRawUnsafe<Array<any>>(
        `SELECT user_id, COUNT(*)::int AS cnt FROM user_achievements WHERE user_id = ANY($1::int[]) GROUP BY user_id`,
        ids
      )
      const counts: Record<string, number> = {}
      for (const id of ids) counts[String(id)] = 0
      for (const row of rows) counts[String(row.user_id)] = Number(row.cnt || 0)
      return NextResponse.json({ counts }, {
        headers: { 'Cache-Control': 'private, max-age=30' },
      })
    } catch (error) {
      console.error('[Achievements] 批量获取成就失败:', error)
      return NextResponse.json({ counts: {} })
    }
  }

  const userId = request.nextUrl.searchParams.get('userId')
  if (!userId) {
    return NextResponse.json({ error: '缺少 userId' }, { status: 400 })
  }

  try {
    const uid = parseInt(userId)

    // 先检查新成就
    await checkAndUnlock(uid)

    // 获取已解锁成就
    const unlocked = await prisma.$queryRawUnsafe<Array<any>>(
      `SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = $1 ORDER BY unlocked_at ASC`,
      uid
    )

    const unlockedMap = new Map<string, string>()
    for (const row of unlocked) {
      unlockedMap.set(row.achievement_id, row.unlocked_at)
    }

    // 组装完整成就列表
    const achievements = ALL_ACHIEVEMENTS.map(ach => ({
      ...ach,
      unlocked: unlockedMap.has(ach.id),
      unlockedAt: unlockedMap.get(ach.id) || null,
    }))

    return NextResponse.json({
      achievements,
      total: achievements.length,
      unlockedCount: unlocked.length,
    })
  } catch (error) {
    console.error('[Achievements] 获取成就失败:', error)
    return NextResponse.json({ error: '获取成就失败' }, { status: 500 })
  }
}
