'use client'

import { useState, useEffect } from 'react'
import {
  CalendarCheck, Share2, BookOpen, MessageCircle, Star,
  Flame, CalendarDays, TrendingUp, Trophy, Award, Compass, ThumbsUp,
  Lock, Sparkles, X
} from 'lucide-react'

interface Achievement {
  id: string
  name: string
  icon: string
  description: string
  condition: string
  unlocked: boolean
  unlockedAt: string | null
}

const ICON_MAP: Record<string, any> = {
  CalendarCheck, Share2, BookOpen, MessageCircle, Star,
  Flame, CalendarDays, TrendingUp, Trophy, Award, Compass, ThumbsUp,
}

export default function AchievementWall({ userId }: { userId: number }) {
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Achievement | null>(null)

  useEffect(() => {
    fetch(`/api/user/achievements?userId=${userId}`)
      .then(r => r.json())
      .then(data => {
        setAchievements(data.achievements || [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [userId])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-neon-green border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const unlockedCount = achievements.filter(a => a.unlocked).length

  return (
    <div>
      {/* 统计头 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-neon-green" />
          <span className="text-sm font-mono text-cyber-foreground">
            成就墙
          </span>
        </div>
        <div className="text-xs font-mono text-cyber-muted-foreground">
          <span className="text-neon-green font-bold">{unlockedCount}</span>
          <span className="mx-1">/</span>
          <span>{achievements.length}</span>
        </div>
      </div>

      {/* 成就网格 */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {achievements.map(ach => {
          const Icon = ICON_MAP[ach.icon]
          return (
            <button
              key={ach.id}
              onClick={() => setSelected(ach)}
              className={`group relative flex flex-col items-center gap-2 rounded-2xl border p-4 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 ${
                ach.unlocked
                  ? 'border-neon-green/40 bg-neon-green/[0.07] shadow-[inset_0_1px_0_var(--glass-highlight),0_8px_20px_rgba(var(--accent-primary-rgb),0.12)] hover:border-neon-green/70 hover:bg-neon-green/10'
                  : 'cursor-pointer border-cyber-border/50 bg-cyber-card/40 shadow-[inset_0_1px_0_var(--glass-highlight)] hover:border-cyber-muted-foreground/40'
              }`}
            >
              {/* 已解锁发光效果 */}
              {ach.unlocked && (
                <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-br from-neon-green/10 via-transparent to-transparent" />
              )}

              {/* 图标 */}
              <div className={`relative w-10 h-10 flex items-center justify-center transition-transform duration-200 ${
                ach.unlocked ? 'group-hover:scale-110' : ''
              }`}>
                {Icon ? (
                  <Icon className={`w-6 h-6 ${
                    ach.unlocked ? 'text-neon-green drop-shadow-[0_0_6px_rgba(var(--accent-primary-rgb),0.5)]' : 'text-cyber-muted-foreground/40'
                  }`} />
                ) : (
                  <div className={`w-6 h-6 ${ach.unlocked ? 'text-neon-green' : 'text-cyber-muted-foreground/40'}`}>🏆</div>
                )}
                {!ach.unlocked && (
                  <Lock className="absolute -bottom-1 -right-1 w-3.5 h-3.5 text-cyber-muted-foreground/30" />
                )}
              </div>

              {/* 名称 */}
              <span className={`text-[11px] font-mono text-center leading-tight ${
                ach.unlocked ? 'text-cyber-foreground font-medium' : 'text-cyber-muted-foreground/50'
              }`}>
                {ach.name}
              </span>

              {/* 已解锁标签 */}
              {ach.unlocked && (
                <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-neon-green rounded-full flex items-center justify-center">
                  <div className="w-2 h-2 bg-cyber-background" style={{ clipPath: 'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)' }} />
                </div>
              )}
            </button>
          )
        })}
      </div>

      {/* 详情弹窗 */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div
            className="relative mx-4 w-full max-w-sm rounded-2xl border border-cyber-border/70 bg-cyber-card/90 p-6 shadow-[inset_0_1px_0_var(--glass-highlight),0_24px_64px_rgba(0,0,0,0.5)] backdrop-blur-2xl"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setSelected(null)}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border border-cyber-border/70 text-cyber-muted-foreground transition-colors hover:border-neon-green/60 hover:text-cyber-foreground"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center">
              {/* 大图标 */}
              <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border ${
                selected.unlocked ? 'border-neon-green/40 bg-neon-green/10 shadow-[0_0_24px_rgba(var(--accent-primary-rgb),0.2)]' : 'border-cyber-border/70 bg-cyber-card/50'
              }`}>
                {(() => {
                  const Icon = ICON_MAP[selected.icon]
                  return Icon ? (
                    <Icon className={`w-8 h-8 ${selected.unlocked ? 'text-neon-green drop-shadow-[0_0_8px_rgba(var(--accent-primary-rgb),0.5)]' : 'text-cyber-muted-foreground/40'}`} />
                  ) : (
                    <span className="text-2xl">🏆</span>
                  )
                })()}
              </div>

              <h3 className={`text-lg font-orbitron font-bold mb-1 ${selected.unlocked ? 'text-neon-green' : 'text-cyber-muted-foreground'}`}>
                {selected.name}
              </h3>

              <p className="text-sm text-cyber-muted-foreground font-mono mb-3">
                {selected.description}
              </p>

              <div className={`rounded-xl border px-3 py-2 font-mono text-xs ${
                selected.unlocked
                  ? 'border-neon-green/30 bg-neon-green/10 text-neon-green'
                  : 'border-cyber-border/70 bg-cyber-card/45 text-cyber-muted-foreground'
              }`}>
                {selected.unlocked ? (
                  <>✅ 已解锁 · {new Date(selected.unlockedAt!).toLocaleDateString('zh-CN')}</>
                ) : (
                  <>🔒 {selected.condition}</>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
