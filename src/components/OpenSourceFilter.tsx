'use client'

import { FolderGit2, ArrowUpDown, Star, Clock, Zap } from 'lucide-react'
import { useUrlQuery, navigateQuery, isPlainClick, type QueryInput } from '@/lib/use-url-query'

interface Category {
  id: number
  name: string
  slug: string
}

interface OpenSourceFilterProps {
  categories: Category[]
  categoryCountMap: Record<number, number>
  totalCount: number
}

function buildHref(newLang?: string, newSort?: string) {
  const params = new URLSearchParams()
  if (newLang) params.set('lang', newLang)
  if (newSort) params.set('sort', newSort)
  const queryString = params.toString()
  return queryString ? `/opensource?${queryString}` : '/opensource'
}

export default function OpenSourceFilter({ categories, categoryCountMap, totalCount }: OpenSourceFilterProps) {
  const query = useUrlQuery()
  const lang = query.lang
  const sort = query.sort || ''

  const go = (e: React.MouseEvent<HTMLAnchorElement>, next: QueryInput) => {
    if (!isPlainClick(e)) return
    e.preventDefault()
    navigateQuery(next, { scroll: false, pathname: '/opensource' })
  }

  return (
    <div className="space-y-5">
      {/* 分类筛选 */}
      <div className="card-cyber overflow-hidden">
        <div className="px-5 py-4 border-b border-cyber-border/70">
          <h3 className="font-orbitron font-bold text-sm text-cyber-foreground flex items-center gap-2 tracking-wide">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-neon-green/30 bg-neon-green/10">
              <FolderGit2 className="w-3.5 h-3.5 text-neon-green" />
            </span>
            工具分类
          </h3>
        </div>
        <div className="p-3 space-y-1">
          <a
            href="/opensource"
            onClick={(e) => go(e, {})}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all duration-200 font-mono text-sm ${
              !lang
                ? 'bg-neon-green/10 text-neon-green border border-neon-green/35 shadow-neon-sm'
                : 'text-cyber-muted-foreground border border-transparent hover:text-cyber-foreground hover:bg-cyber-muted/40'
            }`}
          >
            <span>全部</span>
            <span className="text-xs opacity-70 tabular-nums">{totalCount}</span>
          </a>
          {categories.map((cat) => (
            <a
              key={cat.id}
              href={buildHref(cat.slug)}
              onClick={(e) => go(e, { lang: cat.slug })}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all duration-200 font-mono text-sm ${
                lang === cat.slug
                  ? 'bg-neon-green/10 text-neon-green border border-neon-green/35 shadow-neon-sm'
                  : 'text-cyber-muted-foreground border border-transparent hover:text-cyber-foreground hover:bg-cyber-muted/40'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-xs opacity-70 tabular-nums">{categoryCountMap[cat.id] || 0}</span>
            </a>
          ))}
        </div>
      </div>

      {/* 排序 */}
      <div className="card-cyber overflow-hidden">
        <div className="px-5 py-4 border-b border-cyber-border/70">
          <h3 className="font-orbitron font-bold text-sm text-cyber-foreground flex items-center gap-2 tracking-wide">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-neon-cyan/30 bg-neon-cyan/10">
              <ArrowUpDown className="w-3.5 h-3.5 text-neon-cyan" />
            </span>
            排序方式
          </h3>
        </div>
        <div className="p-3 space-y-1">
          {[
            { label: 'Star 最多', value: '', icon: Star },
            { label: '最新发布', value: 'newest', icon: Clock },
            { label: '推荐最多', value: 'upvotes', icon: Zap },
          ].map((s) => (
            <a
              key={s.value}
              href={buildHref(lang || undefined, s.value)}
              onClick={(e) => go(e, { lang, sort: s.value })}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all duration-200 font-mono text-sm border ${
                sort === s.value
                  ? 'bg-neon-cyan/10 text-neon-cyan border-neon-cyan/35 shadow-neon-sm'
                  : 'text-cyber-muted-foreground border-transparent hover:text-cyber-foreground hover:bg-cyber-muted/40'
              }`}
            >
              <s.icon className="w-4 h-4" />
              {s.label}
            </a>
          ))}
        </div>
      </div>

      {/* 开源精神 */}
      <div className="card-cyber relative overflow-hidden p-5">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-neon-green/15 blur-2xl" aria-hidden="true" />
        <h4 className="relative font-orbitron font-bold text-cyber-foreground mb-2.5 text-sm tracking-wide">开源精神</h4>
        <p className="relative text-cyber-muted-foreground text-xs font-mono leading-relaxed space-y-1">
          <span className="block">开源软件让 AI 技术更加民主化</span>
          <span className="block">自由使用、修改和分发</span>
          <span className="block">社区驱动的持续创新</span>
        </p>
      </div>
    </div>
  )
}
