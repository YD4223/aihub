import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/auth'
import { getLevelByExp, getLevelConfig, WEB_SEARCH_MIN_LEVEL } from '@/lib/level'

export interface UserLevelInfo {
  userId: number
  role: string
  level: number
  exp: number
}

// 读取用户当前等级与经验（等级同时参考 exp 计算，避免历史数据等级未同步）
export async function getUserLevel(userId: number): Promise<{ level: number; exp: number }> {
  try {
    const rows = await prisma.$queryRawUnsafe<Array<any>>(
      `SELECT exp, level FROM users WHERE id = $1 LIMIT 1`,
      userId
    )
    const row = Array.isArray(rows) ? rows[0] : null
    const exp = Number(row?.exp || 0)
    const storedLevel = Number(row?.level || 1)
    return { level: Math.max(storedLevel, getLevelByExp(exp)), exp }
  } catch (error) {
    console.error('[UserLevel] 读取等级失败:', error)
    return { level: 1, exp: 0 }
  }
}

// 全网搜索访问校验：必须登录且达到 Lv.2
export async function requireWebSearchAccess(request: NextRequest): Promise<UserLevelInfo | NextResponse> {
  const auth = await requireUser(request)
  if (auth instanceof NextResponse) {
    return NextResponse.json(
      { error: '请先登录后再使用全网搜索', code: 'LOGIN_REQUIRED' },
      { status: 401 }
    )
  }

  const { level, exp } = await getUserLevel(auth.userId)
  if (level < WEB_SEARCH_MIN_LEVEL) {
    const requiredExp = getLevelConfig(WEB_SEARCH_MIN_LEVEL).expRequired
    return NextResponse.json(
      {
        error: `全网搜索需达到 Lv.${WEB_SEARCH_MIN_LEVEL} 解锁（当前 Lv.${level}，还需 ${Math.max(0, requiredExp - exp)} 经验）`,
        code: 'LEVEL_REQUIRED',
        requiredLevel: WEB_SEARCH_MIN_LEVEL,
        currentLevel: level,
        exp,
        requiredExp,
      },
      { status: 403 }
    )
  }

  return { userId: auth.userId, role: auth.role, level, exp }
}
