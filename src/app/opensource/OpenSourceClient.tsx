'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Star, ExternalLink, Github, RefreshCw } from 'lucide-react'
import OpenSourceFilter from '@/components/OpenSourceFilter'
import { useUrlQuery } from '@/lib/use-url-query'

export interface OpenSourceTool {
  id: number
  name: string
  slug: string
  shortDesc: string | null
  tags: string | null
  stars: number
  githubUrl: string | null
  websiteUrl: string | null
  category: { name: string; slug: string } | null
}

interface Category {
  id: number
  name: string
  slug: string
}

interface OpenSourceClientProps {
  initialTools: OpenSourceTool[]
  categories: Category[]
  categoryCountMap: Record<number, number>
  totalCount: number
}

// 模块级缓存 + 进行中请求合并
const osCache = new Map<string, OpenSourceTool[]>()
const osInflight = new Map<string, Promise<OpenSourceTool[]>>()

function fetchOpenSource(key: string, lang: string, sort: string): Promise<OpenSourceTool[]> {
  const cached = osCache.get(key)
  if (cached) return Promise.resolve(cached)

  const inflight = osInflight.get(key)
  if (inflight) return inflight

  const sp = new URLSearchParams()
  if (lang) sp.set('lang', lang)
  if (sort) sp.set('sort', sort)

  const request = fetch(`/api/opensource?${sp.toString()}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = (await res.json()) as { tools: OpenSourceTool[] }
      const tools = Array.isArray(payload.tools) ? payload.tools : []
      osCache.set(key, tools)
      return tools
    })
    .finally(() => {
      osInflight.delete(key)
    })

  osInflight.set(key, request)
  return request
}

// 根据字符串生成一致的颜色
function stringToColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const colors = [
    'rgb(var(--accent-cyan-rgb))', 'rgb(var(--accent-primary-rgb))', 'rgb(var(--accent-magenta-rgb))', '#ff6b6b', '#ffd93d',
    '#6bcf7f', '#4ecdc4', '#ff6b9d', '#c7ceea', '#95e1d3'
  ]
  return colors[Math.abs(hash) % colors.length]
}

function ListSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="bg-cyber-card border border-cyber-border p-5 animate-pulse"
          style={{
            clipPath: 'polygon(0 10px, 10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px))'
          }}
        >
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 bg-cyber-muted flex-shrink-0" />
            <div className="w-12 h-12 bg-cyber-muted flex-shrink-0" />
            <div className="flex-1 space-y-3">
              <div className="h-4 w-1/3 bg-cyber-muted" />
              <div className="h-3 w-2/3 bg-cyber-muted/60" />
              <div className="h-3 w-1/2 bg-cyber-muted/40" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function OpenSourceClient({
  initialTools,
  categories,
  categoryCountMap,
  totalCount,
}: OpenSourceClientProps) {
  const urlQuery = useUrlQuery()
  const lang = urlQuery.lang || ''
  const sort = urlQuery.sort || ''
  const isDefault = !lang && !sort

  const key = `${lang}|${sort}`
  const [data, setData] = useState<{ key: string; tools: OpenSourceTool[] } | null>(null)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (isDefault) {
      setErrorKey(null)
      return
    }

    let cancelled = false
    setErrorKey(null)

    fetchOpenSource(key, lang, sort)
      .then((tools) => {
        if (!cancelled) setData({ key, tools })
      })
      .catch(() => {
        if (!cancelled) setErrorKey(key)
      })

    return () => {
      cancelled = true
    }
  }, [isDefault, key, lang, sort, reloadTick])

  const loading = !isDefault && data?.key !== key && errorKey !== key
  const failed = !isDefault && errorKey === key
  const tools = isDefault ? initialTools : data?.key === key ? data.tools : []

  return (
    <div data-initial-view={isDefault ? '' : undefined} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar */}
        <div className="lg:col-span-1">
          <OpenSourceFilter
            categories={categories}
            categoryCountMap={categoryCountMap}
            totalCount={totalCount}
          />
        </div>

        {/* Main Content */}
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-6">
            <span className="text-cyber-muted-foreground font-mono">
              {loading ? (
                <>{'>'} 加载中...</>
              ) : (
                <>{'>'} 共 <strong className="text-neon-green">{tools.length}</strong> 个开源项目</>
              )}
            </span>
          </div>

          {loading ? (
            <ListSkeleton />
          ) : failed ? (
            <div
              className="text-center py-20 bg-cyber-card border border-cyber-border"
              style={{
                clipPath: 'polygon(0 12px, 12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px))'
              }}
            >
              <p className="text-cyber-muted-foreground font-mono mb-4">加载失败，请稍后重试</p>
              <button
                onClick={() => {
                  osCache.delete(key)
                  osInflight.delete(key)
                  setData(null)
                  setReloadTick(t => t + 1)
                }}
                className="btn-cyber inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                重新加载
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {tools.map((tool, index) => (
                <div
                  key={tool.id}
                  className="group relative"
                  style={{
                    clipPath: 'polygon(0 10px, 10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px))'
                  }}
                >
                  <div className="bg-cyber-card border border-cyber-border p-5 hover:border-neon-green/50 hover:shadow-[0_0_25px_rgba(var(--accent-primary-rgb),0.15)] transition-all duration-300">
                    <div className="flex items-start gap-4">
                      {/* Rank */}
                      <div 
                        className="w-8 h-8 flex items-center justify-center flex-shrink-0 font-orbitron font-bold text-sm text-cyber-muted-foreground bg-cyber-muted border border-cyber-border"
                        style={{
                          clipPath: 'polygon(0 4px, 4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px))'
                        }}
                      >
                        {index + 1}
                      </div>

                      {/* Logo - 使用首字母彩色图标 */}
                      <div 
                        className="w-12 h-12 flex items-center justify-center flex-shrink-0 relative overflow-hidden"
                        style={{ 
                          background: `linear-gradient(135deg, ${stringToColor(tool.name)}20, ${stringToColor(tool.name)}40)`,
                          clipPath: 'polygon(0 6px, 6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px))'
                        }}
                      >
                        <span 
                          className="text-xl font-bold"
                          style={{ color: stringToColor(tool.name) }}
                        >
                          {tool.name.charAt(0).toUpperCase()}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div>
                            <Link
                              href={`/tools/${tool.slug}`}
                              className="text-lg font-semibold text-cyber-foreground hover:text-neon-green transition-colors"
                            >
                              {tool.name}
                            </Link>
                            {tool.category && (
                              <span 
                                className="ml-2 px-2 py-0.5 bg-cyber-muted text-cyber-muted-foreground text-xs font-mono border border-cyber-border"
                                style={{
                                  clipPath: 'polygon(0 3px, 3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px))'
                                }}
                              >
                                {tool.category.name}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            {tool.githubUrl && (
                              <a
                                href={tool.githubUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 px-3 py-1.5 bg-cyber-muted text-cyber-foreground border border-cyber-border text-sm hover:border-neon-green hover:text-neon-green transition-all duration-200 font-mono"
                                style={{
                                  clipPath: 'polygon(0 4px, 4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px))'
                                }}
                              >
                                <Github className="w-4 h-4 flex-shrink-0" />
                                GitHub
                              </a>
                            )}
                            {tool.websiteUrl && (
                            <a
                              href={tool.websiteUrl.replace(/^http:\/\//i, 'https://')}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 px-3 py-1.5 bg-neon-green/10 text-neon-green border border-neon-green text-sm hover:bg-neon-green hover:text-cyber-background transition-all duration-200 font-mono sm:webclip"
                              style={{
                                clipPath: 'polygon(0 4px, 4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px))'
                              }}
                            >
                              <ExternalLink className="w-4 h-4 flex-shrink-0" />
                              官网
                            </a>
                            )}
                          </div>
                        </div>

                        {/* Description */}
                        <p className="text-cyber-muted-foreground mt-2 text-sm line-clamp-2">{tool.shortDesc}</p>

                        {/* Tags */}
                        {tool.tags && (
                          <div className="flex flex-wrap gap-2 mt-3">
                            {tool.tags.split(',').slice(0, 4).map(tag => tag.trim()).filter(Boolean).map((tag) => (
                              <span 
                                key={tag} 
                                className="px-2 py-1 bg-cyber-muted text-cyber-muted-foreground text-xs font-mono border border-cyber-border hover:border-neon-cyan hover:text-neon-cyan transition-colors cursor-pointer"
                                style={{
                                  clipPath: 'polygon(0 2px, 2px 0, calc(100% - 2px) 0, 100% 2px, 100% calc(100% - 2px), calc(100% - 2px) 100%, 2px 100%, 0 calc(100% - 2px))'
                                }}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Stats */}
                        <div className="flex items-center gap-6 mt-3 text-sm font-mono">
                          <span className="flex items-center gap-1 text-cyber-muted-foreground">
                            <Star className="w-4 h-4 text-neon-yellow" />
                            {tool.stars > 0 ? tool.stars.toLocaleString() : '—'}
                          </span>
                          <span 
                            className="px-2 py-0.5 bg-neon-green/10 text-neon-green text-xs border border-neon-green/50"
                            style={{
                              clipPath: 'polygon(0 3px, 3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px))'
                            }}
                          >
                            开源免费
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {tools.length === 0 && (
                <div 
                  className="text-center py-20 bg-cyber-card border border-cyber-border"
                  style={{
                    clipPath: 'polygon(0 12px, 12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px))'
                  }}
                >
                  <div className="text-5xl mb-4">🔍</div>
                  <h3 className="text-xl font-orbitron font-semibold text-cyber-foreground">暂无数据</h3>
                  <p className="text-cyber-muted-foreground mt-2 font-mono">未找到符合条件的开源项目</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
