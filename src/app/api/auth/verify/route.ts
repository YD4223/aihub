import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// POST /api/auth/verify  body: { userId, token } —— 校验 sessionToken 是否有效
// 改为 POST + body：token 不再出现在 URL 查询串，避免被访问日志/Referer 记录
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const rawUserId = body?.userId
    const token = typeof body?.token === 'string' ? body.token : ''

    const userId = parseInt(String(rawUserId ?? ''), 10)
    if (!Number.isInteger(userId) || !token) {
      return NextResponse.json({ valid: false, error: '参数不完整' }, { status: 400 })
    }

    const result = await prisma.$queryRawUnsafe<Array<any>>(
      `SELECT "sessionToken" FROM users WHERE id = $1`,
      userId
    )

    if (!Array.isArray(result) || result.length === 0) {
      return NextResponse.json({ valid: false, error: '用户不存在' }, { status: 401 })
    }

    const storedToken = result[0].sessionToken

    if (!storedToken) {
      return NextResponse.json({ valid: false, error: '未登录' }, { status: 401 })
    }

    if (storedToken !== token) {
      return NextResponse.json({ valid: false, error: '账号在其他设备登录' }, { status: 401 })
    }

    return NextResponse.json({ valid: true })
  } catch (error: any) {
    console.error('[Verify] 错误:', error)
    return NextResponse.json({ valid: false, error: '校验失败' }, { status: 500 })
  }
}
