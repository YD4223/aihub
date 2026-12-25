'use client'

import { useState, useEffect } from 'react'
import { Heart, Wrench, Sparkles, MessageCircle } from 'lucide-react'

interface Stats {
  toolCount: number
  lifeCount: number
  totalLikes: number
  totalComments: number
}

const ITEMS = [
  { key: 'toolCount' as const, label: '工具分享', icon: Wrench, color: 'text-neon-green', tint: 'bg-neon-green/10 border-neon-green/25' },
  { key: 'lifeCount' as const, label: '生活动态', icon: Sparkles, color: 'text-neon-cyan', tint: 'bg-neon-cyan/10 border-neon-cyan/25' },
  { key: 'totalLikes' as const, label: '总点赞', icon: Heart, color: 'text-neon-magenta', tint: 'bg-neon-magenta/10 border-neon-magenta/25' },
  { key: 'totalComments' as const, label: '总评论', icon: MessageCircle, color: 'text-amber-400', tint: 'bg-amber-400/10 border-amber-400/25' },
]

interface LiveShareStatsProps {
  initialStats: Stats
}

// 紧凑统计条：横向小胶囊，放在页面标题右侧，不再占一大块高度
export default function LiveShareStats({ initialStats }: LiveShareStatsProps) {
  const [stats, setStats] = useState(initialStats)

  const refresh = () => {
    fetch('/api/shares/stats')
      .then(r => r.json())
      .then(data => {
        if (data.totalLikes !== undefined) setStats(data)
      })
      .catch(() => {})
  }

  useEffect(() => {
    window.addEventListener('localStorageChange', refresh)
    return () => window.removeEventListener('localStorageChange', refresh)
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-2">
      {ITEMS.map(({ key, label, icon: Icon, color, tint }) => (
        <div
          key={key}
          className="inline-flex items-center gap-2 rounded-xl border border-cyber-border bg-cyber-card px-3 py-1.5"
          title={label}
        >
          <span className={`flex h-6 w-6 items-center justify-center rounded-lg border ${tint} ${color}`}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="font-orbitron text-[15px] font-bold leading-none text-cyber-foreground">{stats[key]}</span>
          <span className="text-[11px] leading-none text-cyber-muted-foreground font-mono">{label}</span>
        </div>
      ))}
    </div>
  )
}
