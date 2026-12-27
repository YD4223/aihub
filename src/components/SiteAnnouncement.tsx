'use client'

import { useEffect, useState } from 'react'
import { Megaphone } from 'lucide-react'

interface AnnouncementItem {
  id: number
  text: string
  type: string
}

const TYPE_STYLES: Record<string, { label: string; color: string }> = {
  info:    { label: '资讯', color: 'text-neon-cyan border-neon-cyan/50 bg-neon-cyan/10' },
  update:  { label: '更新', color: 'text-neon-green border-neon-green/50 bg-neon-green/10' },
  event:   { label: '活动', color: 'text-neon-magenta border-neon-magenta/50 bg-neon-magenta/10' },
  notice:  { label: '公告', color: 'text-amber-400 border-amber-400/50 bg-amber-400/10' },
}

// 站内公告横幅：放页面顶部显眼位置，亮色喇叭图标 + 大号文字 + 序号胶囊，自动轮播、悬停暂停
export default function SiteAnnouncement() {
  const [list, setList] = useState<AnnouncementItem[]>([])
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    fetch('/api/announcements')
      .then(r => r.json())
      .then(data => {
        if (data.announcements?.length > 0) setList(data.announcements)
      })
      .catch(() => {})
  }, [])

  // 自动轮播
  useEffect(() => {
    if (paused || list.length <= 1) return
    const timer = setInterval(() => {
      setCurrent(prev => (prev + 1) % list.length)
    }, 4500)
    return () => clearInterval(timer)
  }, [paused, list.length])

  if (list.length === 0) return null

  const item = list[current]
  const style = TYPE_STYLES[item.type] || TYPE_STYLES.info

  return (
    <div
      role="region"
      aria-label="站内公告"
      className="relative overflow-hidden rounded-2xl border border-neon-green/35 bg-cyber-card shadow-[0_0_32px_rgba(var(--accent-primary-rgb),0.08)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* 背景光效 */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neon-green/[0.14] via-neon-cyan/[0.05] to-transparent" />
      <div className="pointer-events-none absolute -left-16 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-neon-green/10 blur-3xl" />
      {/* 顶部亮线 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-neon-green/60 to-transparent" />

      <div className="relative flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5">
        {/* 喇叭图标 */}
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-neon-green text-cyber-background shadow-[0_0_18px_rgba(var(--accent-primary-rgb),0.45)]">
          <Megaphone className="h-5 w-5" />
        </div>

        <span className={`flex-shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wider ${style.color}`}>
          {style.label}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-relaxed text-cyber-foreground" title={item.text}>
            {item.text}
          </p>
        </div>

        {/* 轮播指示 */}
        {list.length > 1 && (
          <div className="flex flex-shrink-0 items-center gap-1.5">
            {list.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`查看第 ${i + 1} 条公告`}
                title={`第 ${i + 1} 条`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === current
                    ? 'w-5 bg-neon-green shadow-[0_0_8px_rgba(var(--accent-primary-rgb),0.6)]'
                    : 'w-1.5 bg-cyber-muted-foreground/40 hover:bg-neon-green/60'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
