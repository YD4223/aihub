'use client'

import { useState } from 'react'
import Link from 'next/link'
import { TrendingUp, Star, Zap, BarChart3 } from 'lucide-react'
import TrendChart from './TrendChart'

interface Tool {
  id: number
  name: string
  slug: string
  shortDesc?: string | null
  description?: string | null
  upvotes: number
  stars: number
  tags?: string | null
  category?: {
    name: string
  } | null
  trendHistories?: Array<{
    rank: number | null
    upvotes: number
    viewCount: number
    date: string
  }>
}

interface TrendingToolCardProps {
  tool: Tool
  rank: number
  tab: string
}

// 排名徽章：金银铜 + 其余冷色
function getRankStyle(rank: number): string {
  if (rank === 1) {
    return 'bg-gradient-to-br from-yellow-400/25 to-amber-500/10 border-neon-yellow/70 text-neon-yellow shadow-[0_0_18px_rgba(var(--accent-yellow-rgb),0.3)]'
  } else if (rank === 2) {
    return 'bg-gradient-to-br from-slate-400/30 to-slate-500/10 border-slate-400/60 text-cyber-foreground'
  } else if (rank === 3) {
    return 'bg-gradient-to-br from-orange-400/30 to-orange-600/10 border-orange-400/60 text-cyber-foreground'
  } else {
    return 'bg-cyber-muted/70 border-cyber-border text-cyber-muted-foreground'
  }
}

export default function TrendingToolCard({ tool, rank, tab }: TrendingToolCardProps) {
  const [showChart, setShowChart] = useState(false)

  // 从趋势历史计算变化百分比
  const calcChange = () => {
    if (!tool.trendHistories || tool.trendHistories.length < 2) return null
    const sorted = [...tool.trendHistories].sort((a, b) => a.date.localeCompare(b.date))
    const oldest = sorted[0]
    const newest = sorted[sorted.length - 1]
    if (oldest.viewCount <= 0) return null
    return Math.round(((newest.viewCount - oldest.viewCount) / oldest.viewCount) * 100)
  }
  const changePercent = calcChange()

  const tags = tool.tags ? tool.tags.split(',').slice(0, 3) : []

  return (
    <>
      <div className="card-cyber group relative">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
          {/* Rank */}
          <div className={`w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 font-orbitron font-black text-xl sm:text-2xl rounded-xl border ${getRankStyle(rank)}`}>
            {rank}
          </div>

          {/* Tool Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 mb-2 flex-wrap">
              <h3 className="text-lg font-orbitron font-bold text-cyber-foreground group-hover:text-neon-cyan transition-colors">
                <Link href={`/tools/${tool.slug}`}>
                  {tool.name}
                </Link>
              </h3>
              {tool.category && (
                <span className="px-2.5 py-0.5 rounded-full bg-cyber-muted/60 text-cyber-muted-foreground text-[11px] font-mono border border-cyber-border/70">
                  {tool.category.name}
                </span>
              )}
              {tab === 'trending' && changePercent !== null && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono border flex items-center gap-1 ${
                    changePercent >= 0
                      ? 'bg-neon-green/10 text-neon-green border-neon-green/40'
                      : 'bg-neon-red/10 text-neon-red border-neon-red/40'
                  }`}
                >
                  <TrendingUp className="w-3 h-3" />
                  {changePercent >= 0 ? '+' : ''}{changePercent}%
                </span>
              )}
              {tab === 'newest' && (
                <span className="px-2.5 py-0.5 rounded-full bg-neon-cyan/10 text-neon-cyan text-[11px] font-mono border border-neon-cyan/40">
                  NEW
                </span>
              )}
              {tab === 'rated' && tool.stars > 50000 && (
                <span className="px-2.5 py-0.5 rounded-full bg-neon-yellow/10 text-neon-yellow text-[11px] font-mono border border-neon-yellow/40">
                  ⭐ 热门
                </span>
              )}
            </div>
            <p className="text-cyber-muted-foreground text-sm mb-3 line-clamp-2 font-mono leading-relaxed">
              {tool.shortDesc || tool.description}
            </p>
            <div className="flex items-center gap-4 text-xs sm:text-sm font-mono text-cyber-muted-foreground flex-wrap">
              <span className="flex items-center gap-1.5">
                <Star className="w-4 h-4 text-neon-yellow" />
                {(tool.stars || 0).toLocaleString()}
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-neon-magenta" />
                {(tool.upvotes || 0).toLocaleString()}
              </span>
              {tags.length > 0 && (
                <div className="flex gap-1.5">
                  {tags.map((tag: string) => (
                    <span
                      key={tag}
                      className="text-[11px] bg-cyber-muted/50 px-2 py-0.5 rounded-full text-cyber-muted-foreground border border-cyber-border/60"
                    >
                      {tag.trim()}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex sm:flex-col gap-2 flex-shrink-0">
            <button
              onClick={() => setShowChart(true)}
              className="px-3 py-1.5 rounded-lg bg-neon-cyan/10 text-neon-cyan border border-neon-cyan/40 font-mono text-xs tracking-wider hover:bg-neon-cyan hover:text-cyber-background transition-all duration-200 flex items-center justify-center gap-1.5"
            >
              <BarChart3 className="w-3 h-3" />
              趋势
            </button>
            <Link
              href={`/tools/${tool.slug}`}
              className="px-3 py-1.5 rounded-lg bg-neon-magenta/10 text-neon-magenta border border-neon-magenta/40 font-mono text-xs tracking-wider hover:bg-neon-magenta hover:text-cyber-background transition-all duration-200 text-center"
            >
              查看
            </Link>
          </div>
        </div>
      </div>

      {/* Trend Chart Modal */}
      {showChart && (
        <TrendChart
          toolId={tool.id}
          toolName={tool.name}
          onClose={() => setShowChart(false)}
        />
      )}
    </>
  )
}
