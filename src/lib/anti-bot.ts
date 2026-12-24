import { NextResponse } from 'next/server'
import { getClientIp, verifyTurnstileToken } from '@/lib/turnstile'

// 表单防机器人：蜜罐字段 + 最小填写时间 + Cloudflare Turnstile（如已配置）
// 客户端提交时附带 _hp（隐藏字段）、_ts（表单打开时间戳）、turnstileToken（人机验证 token）

export function checkHoneypotAndTiming(body: any): string | null {
  if (!body || typeof body !== 'object') return null

  // 蜜罐字段被填写 → 机器人
  if (typeof body._hp === 'string' && body._hp.trim() !== '') {
    return '提交被拦截：检测到异常表单'
  }

  // 打开表单后不到 800ms 就提交 → 机器人
  const ts = Number(body._ts)
  if (Number.isFinite(ts) && ts > 0) {
    const elapsed = Date.now() - ts
    if (elapsed >= 0 && elapsed < 800) {
      return '操作太快了，请稍后再试'
    }
  }
  return null
}

// 统一校验入口：路由在读取 body 后调用；通过返回 null，否则返回可直接 return 的 NextResponse
export async function verifySubmissionGuard(request: Request, body: any): Promise<NextResponse | null> {
  const botError = checkHoneypotAndTiming(body)
  if (botError) {
    return NextResponse.json({ error: botError }, { status: 400 })
  }

  const token = body && typeof body === 'object' ? body.turnstileToken : undefined
  const result = await verifyTurnstileToken(token, getClientIp(request))
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error || '人机验证失败，请重试', code: 'TURNSTILE_FAILED' },
      { status: 400 }
    )
  }
  return null
}
