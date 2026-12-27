'use client'

import TrendingToolCard from '@/components/TrendingToolCard'
import { useUrlQuery, navigateQuery, isPlainClick } from '@/lib/use-url-query'
import { Flame, Clock, Star } from 'lucide-react'

export interface TrendingTool {
  id: number
  name: string
  slug: string
  shortDesc?: string | null
  description?: string | null
  upvotes: number
  stars: number
  tags?: string | null
  category?: { name: string } | null
  trendHistories?: Array<{
    rank: number | null
    upvotes: number
    viewCount: number
    date: string
  }>
}

export interface TrendingTabsData {
  trending: TrendingTool[]
  newest: TrendingTool[]
  rated: TrendingTool[]
}

type TabId = keyof TrendingTabsData

const TABS: Array<{ id: TabId; label: string; icon: typeof Flame; color: string }> = [
  { id: 'trending', label: '热度飙升', icon: Flame, color: 'neon-magenta' },
  { id: 'newest', label: '最新发布', icon: Clock, color: 'neon-cyan' },
  { id: 'rated', label: '评分最高', icon: Star, color: 'neon-green' },
]

export default function TrendingClient({ data }: { data: TrendingTabsData }) {
  const query = useUrlQuery()
  const tab: TabId = query.tab === 'newest' || query.tab === 'rated' ? query.tab : 'trending'
  const tools = data[tab] || []

  return (
    <>
      {/* Tabs */}
      <div
        data-initial-view={tab === 'trending' ? '' : undefined}
        className="sticky top-16 z-40 border-b border-cyber-border/60 bg-cyber-background/60 backdrop-blur-xl"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-2 py-3.5 overflow-x-auto scrollbar-hide">
            {TABS.map((t) => {
              const Icon = t.icon
              const isActive = tab === t.id
              const activeCls = t.color === 'neon-magenta'
                ? 'bg-gradient-to-r from-neon-magenta to-neon-yellow text-cyber-background border-transparent shadow-neon-secondary font-semibold'
                : t.color === 'neon-cyan'
                  ? 'bg-gradient-to-r from-neon-cyan to-neon-green text-cyber-background border-transparent shadow-neon-tertiary font-semibold'
                  : 'bg-gradient-to-r from-neon-green to-neon-cyan text-cyber-background border-transparent shadow-neon font-semibold'

              return (
                <a
                  key={t.id}
                  href={`/trending?tab=${t.id}`}
                  onClick={(e) => {
                    if (!isPlainClick(e)) return
                    e.preventDefault()
                    navigateQuery({ tab: t.id }, { pathname: '/trending' })
                  }}
                  className={`flex items-center gap-1.5 px-4 py-2 font-mono text-xs sm:text-sm whitespace-nowrap rounded-full border transition-all duration-200 ${
                    isActive
                      ? activeCls
                      : 'bg-cyber-card/50 border-cyber-border/70 text-cyber-muted-foreground backdrop-blur-md hover:border-neon-cyan/50 hover:text-cyber-foreground'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </a>
              )
            })}
          </div>
        </div>
      </div>

      {/* Tools List */}
      <div
        data-initial-view={tab === 'trending' ? '' : undefined}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
      >
        <div className="flex items-center gap-3 mb-6">
          <h2 className="text-xl font-orbitron font-bold text-cyber-foreground heading-frost">
            {tab === 'trending' && '本周热度飙升'}
            {tab === 'newest' && '最新发布工具'}
            {tab === 'rated' && '评分最高工具'}
          </h2>
          <span className="text-sm font-mono text-cyber-muted-foreground">
            // 共 {tools.length} 个
          </span>
        </div>

        {tools.length === 0 ? (
          <div
            className="text-center py-12 text-cyber-muted-foreground font-mono card-cyber"
          >
            暂无数据
          </div>
        ) : (
          <div className="space-y-4">
            {tools.map((tool, index) => (
              <TrendingToolCard
                key={tool.id}
                tool={tool}
                rank={index + 1}
                tab={tab}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}
