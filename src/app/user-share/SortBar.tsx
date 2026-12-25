'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Clock, Flame, Heart, MessageCircle, Eye, Check, Star } from 'lucide-react'
import { SORT_KEYS, SORT_LABELS, SORT_PREF_COOKIE, type SortKey } from './sorts'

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
  /** 用户已保存的默认排序（来自 cookie，无则为 null） */
  prefSort: SortKey | null
}

// 排序切换条：点击即切换列表排序；带「设为默认排序」按钮（写 cookie，服务端读取，下次进来直接按偏好排）
export default function SortBar({ tab, search, sort, prefSort }: SortBarProps) {
  const [pref, setPref] = useState<SortKey | null>(prefSort)

  useEffect(() => {
    setPref(prefSort)
  }, [prefSort])

  const buildHref = (key: SortKey) => {
    const params = new URLSearchParams()
    params.set('tab', tab)
    params.set('sort', key)
    if (search) params.set('search', search)
    return `/user-share?${params.toString()}`
  }

  const savePref = (key: SortKey) => {
    // cookie 一年有效，服务端渲染页面时读取它作为默认排序
    document.cookie = `${SORT_PREF_COOKIE}=${key}; path=/; max-age=31536000; samesite=lax`
    setPref(key)
  }

  const clearPref = () => {
    document.cookie = `${SORT_PREF_COOKIE}=; path=/; max-age=0; samesite=lax`
    setPref(null)
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs text-cyber-muted-foreground font-mono">排序</span>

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

      <div className="ml-auto flex items-center gap-2">
        {pref && pref !== sort && (
          <span className="hidden sm:inline text-[11px] text-cyber-muted-foreground font-mono">
            当前默认：{SORT_LABELS[pref]}
          </span>
        )}
        {pref === sort ? (
          <button
            type="button"
            onClick={clearPref}
            title="取消后，未指定排序时默认按「最新」展示"
            className="inline-flex items-center gap-1.5 rounded-full border border-neon-green/40 bg-neon-green/10 px-3 py-1.5 text-[12px] font-mono text-neon-green hover:bg-neon-green/20 transition-colors"
          >
            <Check className="h-3.5 w-3.5" />
            已设为默认
            <span className="text-neon-green/60">· 取消</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => savePref(sort)}
            title="记住当前排序，下次进入分享页自动按它展示"
            className="inline-flex items-center gap-1.5 rounded-full border border-cyber-border px-3 py-1.5 text-[12px] font-mono text-cyber-muted-foreground hover:border-neon-green/50 hover:text-neon-green transition-colors"
          >
            <Star className="h-3.5 w-3.5" />
            设为默认排序
          </button>
        )}
      </div>
    </div>
  )
}
