import type { CSSProperties } from 'react'
import { Github } from 'lucide-react'

// 登录 / 注册页的社媒悬浮气泡：摆在卡片两侧留白处，桌面端漂浮、悬停出提示；小屏退化为卡片内一行小图标。
// 链接与页脚「关注我」保持一致（改链接时两处都要改）。

type IconType = 'x' | 'bilibili' | 'telegram' | 'github'

interface SocialItem {
  id: string
  /** 无障碍名称（读屏用） */
  label: string
  /** 气泡上那句「皮」文案（悬停提示 + 开场自动冒泡一次） */
  hint: string
  href: string
  /** 气泡强调色（RGB 三元组，供 rgba(var(--bubble-rgb), a) 使用） */
  rgb: string
  icon: IconType
}

const SOCIALS: SocialItem[] = [
  { id: 'x', label: 'X · 关注我', hint: 'X · 关注一下，不亏', href: 'https://x.com/PengSharw9966', rgb: '231,233,234', icon: 'x' },
  { id: 'bilibili', label: 'B站 · 看我的视频', hint: 'B站 · 视频比登录香', href: 'https://b23.tv/smNNJTa', rgb: '251,114,153', icon: 'bilibili' },
  { id: 'telegram', label: 'Telegram · 交流群', hint: 'TG · 群里就差你了', href: 'https://t.me/AT9966p', rgb: '42,171,238', icon: 'telegram' },
  { id: 'github', label: 'GitHub · 开源主页', hint: 'GitHub · 源码给你抄', href: 'https://github.com/YD4223', rgb: '0,255,136', icon: 'github' },
]

function socialOf(id: string): SocialItem {
  return SOCIALS.find((s) => s.id === id) as SocialItem
}

interface BubblePlacement {
  id: string
  size: number
  /** 定位（相对整页容器） */
  position: CSSProperties
  floatDuration: string
  floatDelay: string
  popDelay: string
  /** 开场「冒个泡」说文案的延迟（仅 ≥1280px 生效，错开避免一起刷屏） */
  peekDelay: string
  tipSide: 'left' | 'right'
}

// 桌面端 4 个气泡：左右各 2 个，错落摆放在卡片两侧留白里（<1024px 时整层隐藏）
const BUBBLES: BubblePlacement[] = [
  { id: 'x', size: 62, position: { left: '8%', top: '21%' }, floatDuration: '6.4s', floatDelay: '0s', popDelay: '0.10s', peekDelay: '1.0s', tipSide: 'right' },
  { id: 'telegram', size: 54, position: { left: '15%', top: '53%' }, floatDuration: '5.3s', floatDelay: '-1.9s', popDelay: '0.40s', peekDelay: '3.4s', tipSide: 'right' },
  { id: 'bilibili', size: 64, position: { right: '9%', top: '28%' }, floatDuration: '5.9s', floatDelay: '-0.9s', popDelay: '0.22s', peekDelay: '2.2s', tipSide: 'left' },
  { id: 'github', size: 54, position: { right: '16%', top: '60%' }, floatDuration: '6.8s', floatDelay: '-2.7s', popDelay: '0.52s', peekDelay: '4.6s', tipSide: 'left' },
]

function SocialIcon({ type }: { type: IconType }) {
  if (type === 'github') return <Github strokeWidth={1.8} />
  if (type === 'x') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    )
  }
  if (type === 'bilibili') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373z" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  )
}

/** 桌面端：卡片两侧留白处的悬浮气泡（<1024px 隐藏，由 SocialLinksRow 兜底） */
export default function SocialBubbles() {
  return (
    <div className="hidden lg:block" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
      {BUBBLES.map((b) => {
        const s = socialOf(b.id)
        return (
          <div
            key={b.id}
            className="social-seat"
            style={{
              ...b.position,
              '--float-duration': b.floatDuration,
              '--float-delay': b.floatDelay,
              '--pop-delay': b.popDelay,
              '--peek-delay': b.peekDelay,
            } as CSSProperties}
          >
            <a
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              title={s.hint}
              className="social-bubble"
              style={{ '--bubble-rgb': s.rgb, '--size': `${b.size}px` } as CSSProperties}
            >
              <SocialIcon type={s.icon} />
              <span className={`social-tip ${b.tipSide === 'left' ? 'social-tip-left' : 'social-tip-right'}`} aria-hidden="true">
                {s.hint}
              </span>
              <span className="social-dot" aria-hidden="true" />
            </a>
          </div>
        )
      })}
    </div>
  )
}

/** 小屏（<1024px）：卡片底部一行小图标 */
export function SocialLinksRow({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`}>
      <span className="text-[11px] font-mono tracking-[0.18em] text-cyber-muted-foreground">关注我</span>
      {SOCIALS.map((s) => (
        <a
          key={s.id}
          href={s.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={s.label}
          title={s.label}
          className="social-mini"
          style={{ '--bubble-rgb': s.rgb } as CSSProperties}
        >
          <SocialIcon type={s.icon} />
        </a>
      ))}
    </div>
  )
}
