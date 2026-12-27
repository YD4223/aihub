'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Clock, Flame, Heart, MessageCircle, Eye } from 'lucide-react'
import { SORT_KEYS, SORT_LABELS, type SortKey } from './sorts'
import {
  LAYOUT_KEYS,
  LAYOUT_LABELS,
  LAYOUT_CHANGE_EVENT,
  applyLayout,
  parseLayout,
  type LayoutKey,
} from './layouts'

const SORT_ICONS: Record<SortKey, typeof Clock> = {
  latest: Clock,
  hot: Flame,
  likes: Heart,
  comments: MessageCircle,
  views: Eye,
}

interface SortBarProps {
  tab: string
  search?: string
  sort: SortKey
  /** 服务端从 cookie 读到的当前布局（首屏一致，无闪烁） */
  layout: LayoutKey
}

// 布局图标：用方块数量直观表示 1/2/3/4 列与横向翻阅
function LayoutGlyph({ layout }: { layout: LayoutKey }) {
  const common = { fill: 'currentColor', rx: 0.8 } as const
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      {layout === 'list' && (
        <>
          <rect x="2" y="2.2" width="12" height="2.8" {...common} />
          <rect x="2" y="6.6" width="12" height="2.8" {...common} />
          <rect x="2" y="11" width="12" height="2.8" {...common} />
        </>
      )}
      {layout === 'grid2' && (
        <>
          <rect x="2" y="2.2" width="5.2" height="11.6" {...common} />
          <rect x="8.8" y="2.2" width="5.2" height="11.6" {...common} />
        </>
      )}
      {layout === 'grid3' && (
        <>
          <rect x="1.8" y="2.2" width="3.2" height="11.6" {...common} />
          <rect x="6.4" y="2.2" width="3.2" height="11.6" {...common} />
          <rect x="11" y="2.2" width="3.2" height="11.6" {...common} />
        </>
      )}
      {layout === 'grid4' && (
        <>
          <rect x="1.4" y="2.2" width="2.4" height="11.6" {...common} />
          <rect x="5.3" y="2.2" width="2.4" height="11.6" {...common} />
          <rect x="9.2" y="2.2" width="2.4" height="11.6" {...common} />
          <rect x="13.1" y="2.2" width="1.9" height="11.6" {...common} />
        </>
      )}
      {layout === 'horizontal' && (
        <>
          <rect x="1.6" y="3.2" width="5.6" height="9.6" {...common} />
          <rect x="8.8" y="3.2" width="5.6" height="9.6" {...common} opacity="0.55" />
        </>
      )}
    </svg>
  )
}

// 排序 + 布局切换条：排序走链接（服务端重新排），布局纯客户端即时生效并自动记住到 cookie
export default function SortBar({ tab, search, sort, layout: initialLayout }: SortBarProps) {
  const [layout, setLayout] = useState<LayoutKey>(initialLayout)

  useEffect(() => {
    setLayout(initialLayout)
  }, [initialLayout])

  useEffect(() => {
    const onChange = (e: Event) => {
      const next = parseLayout((e as CustomEvent<string>).detail)
      if (next) setLayout(next)
    }
    window.addEventListener(LAYOUT_CHANGE_EVENT, onChange)
    return () => window.removeEventListener(LAYOUT_CHANGE_EVENT, onChange)
  }, [])

  const buildHref = (key: SortKey) => {
    const params = new URLSearchParams()
    params.set('tab', tab)
    params.set('sort', key)
    if (search) params.set('search', search)
    return `/user-share?${params.toString()}`
  }

  const pickLayout = (key: LayoutKey) => {
    setLayout(key)
    applyLayout(key)
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2.5">
      {/* 排序 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 font-mono text-xs text-cyber-muted-foreground">排序</span>
        {SORT_KEYS.map((key) => {
          const Icon = SORT_ICONS[key]
          const active = sort === key
          return (
            <Link
              key={key}
              href={buildHref(key)}
              scroll={false}
              aria-current={active ? 'true' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                active
                  ? 'border-neon-green/60 bg-neon-green/15 text-neon-green'
                  : 'border-cyber-border text-cyber-muted-foreground hover:border-cyber-muted-foreground/50 hover:text-cyber-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {SORT_LABELS[key]}
            </Link>
          )
        })}
      </div>

      {/* 布局 */}
      <div className="flex items-center gap-1.5 sm:ml-auto">
        <span className="mr-1 font-mono text-xs text-cyber-muted-foreground">布局</span>
        <div
          role="group"
          aria-label="列表布局"
          className="flex items-center gap-0.5 rounded-full border border-cyber-border bg-cyber-background/60 p-1"
        >
          {LAYOUT_KEYS.map((key) => {
            const active = layout === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => pickLayout(key)}
                aria-pressed={active}
                aria-label={LAYOUT_LABELS[key]}
                title={`${LAYOUT_LABELS[key]}（点击切换，自动记住）`}
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                  active
                    ? 'bg-neon-green/15 text-neon-green shadow-[inset_0_0_0_1px_rgba(var(--accent-primary-rgb),0.45)]'
                    : 'text-cyber-muted-foreground hover:bg-cyber-muted hover:text-cyber-foreground'
                }`}
              >
                <LayoutGlyph layout={key} />
              </button>
            )
          })}
        </div>
        <span className="hidden min-w-[48px] font-mono text-[11px] text-cyber-muted-foreground sm:inline">
          {LAYOUT_LABELS[layout]}
        </span>
      </div>
    </div>
  )
}
