// Cloudflare Turnstile 服务端校验（免费人机验证）
// 未配置 TURNSTILE_SECRET_KEY 时自动跳过，不影响本地/未启用环境

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export function isTurnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY)
}

export function getClientIp(request: Request): string {
  const h = request.headers
  return (
    h.get('cf-connecting-ip')?.trim() ||
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip')?.trim() ||
    'unknown'
  )
}

export async function verifyTurnstileToken(
  token: unknown,
  ip?: string
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return { ok: true, skipped: true }

  if (!token || typeof token !== 'string' || token.length > 2048) {
    return { ok: false, error: '请先完成人机验证' }
  }

  try {
    const form = new URLSearchParams({ secret, response: token })
    if (ip && ip !== 'unknown') form.set('remoteip', ip)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    const res = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    })
    clearTimeout(timeout)

    const data = await res.json().catch(() => ({}))
    if (data?.success) return { ok: true }

    const codes = Array.isArray(data?.['error-codes']) ? data['error-codes'] : []
    if (codes.includes('timeout-or-duplicate')) {
      return { ok: false, error: '人机验证已过期，请重新验证' }
    }
    return { ok: false, error: '人机验证失败，请重新验证' }
  } catch (error) {
    console.error('[Turnstile] 校验失败:', error)
    return { ok: false, error: '人机验证服务暂时不可用，请稍后重试' }
  }
}
