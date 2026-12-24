'use client'

import { useEffect, useRef, useState } from 'react'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ''

// 是否启用 Cloudflare Turnstile（配置 NEXT_PUBLIC_TURNSTILE_SITE_KEY 后启用）
export function isTurnstileEnabled(): boolean {
  return Boolean(SITE_KEY)
}

interface TurnstileWidgetProps {
  onToken: (token: string) => void
  resetKey?: number
  className?: string
}

// Cloudflare Turnstile 人机验证组件（免费）
// 未配置 site key 时不渲染任何内容；配置后自动加载官方脚本并渲染验证框
export default function TurnstileWidget({ onToken, resetKey = 0, className = '' }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  useEffect(() => {
    if (!SITE_KEY) return
    let cancelled = false

    const renderWidget = () => {
      if (cancelled || widgetIdRef.current) return
      const turnstile = (window as any).turnstile
      if (!turnstile || !containerRef.current) return
      try {
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          theme: 'dark',
          size: 'flexible',
          retry: 'auto',
          callback: (token: string) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => {
            onTokenRef.current('')
            setFailed(true)
            return true
          },
        })
      } catch (e) {
        console.error('[Turnstile] render failed:', e)
      }
    }

    const scriptId = 'cf-turnstile-script'
    let script = document.getElementById(scriptId) as HTMLScriptElement | null
    if ((window as any).turnstile) {
      renderWidget()
    } else if (script) {
      script.addEventListener('load', renderWidget)
    } else {
      script = document.createElement('script')
      script.id = scriptId
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.addEventListener('load', renderWidget)
      document.head.appendChild(script)
    }

    return () => {
      cancelled = true
      script?.removeEventListener('load', renderWidget)
      const turnstile = (window as any).turnstile
      if (widgetIdRef.current && turnstile) {
        try {
          turnstile.remove(widgetIdRef.current)
        } catch {}
      }
      widgetIdRef.current = null
    }
  }, [])

  // resetKey 变化时重置验证框（提交成功后 token 已被消耗，需要重新验证）
  useEffect(() => {
    if (!SITE_KEY || resetKey === 0) return
    const turnstile = (window as any).turnstile
    if (widgetIdRef.current && turnstile) {
      try {
        turnstile.reset(widgetIdRef.current)
      } catch {}
    }
    setFailed(false)
  }, [resetKey])

  if (!SITE_KEY) return null

  return (
    <div className={className}>
      <div ref={containerRef} />
      {failed && (
        <p className="mt-1 text-[11px] font-mono text-neon-magenta">
          人机验证加载失败，请刷新页面重试
        </p>
      )}
    </div>
  )
}

// 隐藏蜜罐字段（正常用户看不到，机器人若填写会被服务端拦截）
export function HoneypotInput({ inputRef }: { inputRef: React.Ref<HTMLInputElement> }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: '-9999px',
        top: 'auto',
        width: '1px',
        height: '1px',
        overflow: 'hidden',
        opacity: 0,
        pointerEvents: 'none',
      }}
    >
      <label>
        网站
        <input ref={inputRef} type="text" name="_hp" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  )
}
