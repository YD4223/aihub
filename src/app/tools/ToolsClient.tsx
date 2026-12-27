'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import ToolCard from '@/components/ToolCard'
import { useUrlQuery, navigateQuery, buildQueryUrl, isPlainClick } from '@/lib/use-url-query'
import { Terminal, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'

const ITEMS_PER_PAGE = 12

export interface ToolListItem {
  id: number
  name: string
  slug: string
  shortDesc: string | null
  logoUrl: string | null
  websiteUrl: string | null
  githubUrl: string | null
  pricingType: string
  stars: number
  upvotes: number
  viewCount: number
  isOpenSource: boolean
  tags: string | string[] | null
  category: { name: string; slug: string } | null
}

interface ListResponse {
  tools: ToolListItem[]
  total: number
  page: number
  totalPages: number
}

interface ToolsClientProps {
  initialTools: ToolListItem[]
  initialTotal: number
}

function buildApiQuery(params: {
  category: string
  source: string
  search: string
  sort: string
  page: number
}) {
  const sp = new URLSearchParams()
  if (params.category) sp.set('category', params.category)
  if (params.source) sp.set('source', params.source)
  if (params.search) sp.set('search', params.search)
  if (params.sort) sp.set('sort', params.sort)
  sp.set('page', String(params.page))
  sp.set('limit', String(ITEMS_PER_PAGE))
  return sp.toString()
}

// 模块级缓存 + 进行中请求合并：同参数不重复请求，路由来回切换/组件重挂也能直接复用
const listCache = new Map<string, ListResponse>()
const listInflight = new Map<string, Promise<ListResponse>>()
const MAX_CACHE_ENTRIES = 40

function fetchToolList(key: string): Promise<ListResponse> {
  const cached = listCache.get(key)
  if (cached) return Promise.resolve(cached)

  const inflight = listInflight.get(key)
  if (inflight) return inflight

  const request = fetch(`/api/tools/list?${key}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = (await res.json()) as ListResponse
      listCache.set(key, payload)
      if (listCache.size > MAX_CACHE_ENTRIES) {
        const oldest = listCache.keys().next().value
        if (oldest !== undefined) listCache.delete(oldest)
      }
      return payload
    })
    .finally(() => {
      listInflight.delete(key)
    })

  listInflight.set(key, request)
  return request
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="card-cyber p-5 space-y-3 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-cyber-muted/70" />
            <div className="h-4 w-1/2 rounded-lg bg-cyber-muted/70" />
          </div>
          <div className="h-3 w-full rounded-lg bg-cyber-muted/50" />
          <div className="h-3 w-4/5 rounded-lg bg-cyber-muted/50" />
          <div className="h-3 w-2/3 rounded-lg bg-cyber-muted/40" />
        </div>
      ))}
    </div>
  )
}

export default function ToolsClient({ initialTools, initialTotal }: ToolsClientProps) {
  const urlQuery = useUrlQuery()

  const pageRaw = parseInt(urlQuery.page || '1', 10)
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1
  const category = urlQuery.category || ''
  const source = urlQuery.source || ''
  const search = urlQuery.search || ''
  const sort = urlQuery.sort || ''

  // 无任何筛选参数（或仅 sort=stars / page=1）时直接复用构建期渲染好的首屏数据，不请求接口
  const isDefault =
    !category && !source && !search && page === 1 && (!sort || sort === 'stars')

  const key = `${buildApiQuery({ category, source, search, sort, page })}`

  const [data, setData] = useState<{ key: string; payload: ListResponse } | null>(null)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (isDefault) {
      setErrorKey(null)
      return
    }

    let cancelled = false
    setErrorKey(null)

    fetchToolList(key)
      .then((payload) => {
        if (!cancelled) setData({ key, payload })
      })
      .catch(() => {
        if (!cancelled) setErrorKey(key)
      })

    return () => {
      cancelled = true
    }
  }, [isDefault, key, reloadTick])

  const loading = !isDefault && data?.key !== key && errorKey !== key

  const view = useMemo(() => {
    if (isDefault) {
      return {
        tools: initialTools,
        total: initialTotal,
        page: 1,
        totalPages: Math.max(1, Math.ceil(initialTotal / ITEMS_PER_PAGE)),
      }
    }
    if (data?.key === key) {
      return data.payload
    }
    return { tools: [], total: 0, page, totalPages: 1 }
  }, [isDefault, initialTools, initialTotal, data, key, page])

  const currentSort = sort || ''

  const buildToolParams = (targetPage: number) => ({
    category: category || undefined,
    source: source || undefined,
    search: search || undefined,
    sort: currentSort || undefined,
    page: targetPage,
  })

  const handlePageClick = (e: React.MouseEvent<HTMLAnchorElement>, targetPage: number) => {
    if (!isPlainClick(e)) return
    e.preventDefault()
    navigateQuery(buildToolParams(targetPage), { pathname: '/tools', scroll: true })
  }

  const getPageHref = (targetPage: number) =>
    buildQueryUrl('/tools', buildToolParams(targetPage))

  const renderPagination = () => {
    if (loading || view.totalPages <= 1) return null
    const { page: current, totalPages } = view

    return (
      <div className="flex justify-center mt-12">
        <div className="flex gap-2 items-center flex-wrap rounded-2xl border border-cyber-border/70 bg-cyber-card/40 backdrop-blur-md p-1.5 shadow-neon-sm">
          {current > 1 ? (
            <a
              href={getPageHref(current - 1)}
              onClick={(e) => handlePageClick(e, current - 1)}
              className="px-3.5 py-2 rounded-xl text-xs font-mono text-cyber-muted-foreground hover:text-neon-cyan hover:bg-neon-cyan/10 transition-all flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              上一页
            </a>
          ) : (
            <button disabled className="px-3.5 py-2 rounded-xl text-xs font-mono text-cyber-muted-foreground/40 cursor-not-allowed flex items-center gap-1">
              <ChevronLeft className="w-4 h-4" />
              上一页
            </button>
          )}

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter(p => p === 1 || p === totalPages || (p >= current - 1 && p <= current + 1))
            .map((p, index, arr) => (
              <span key={p} className="flex items-center">
                {index > 0 && arr[index - 1] !== p - 1 && (
                  <span className="px-1.5 text-cyber-muted-foreground font-mono">…</span>
                )}
                {p === current ? (
                  <span className="min-w-[36px] h-9 px-3 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-green to-neon-cyan text-cyber-background font-mono font-bold text-sm shadow-neon-sm">
                    {p}
                  </span>
                ) : (
                  <a
                    href={getPageHref(p)}
                    onClick={(e) => handlePageClick(e, p)}
                    className="min-w-[36px] h-9 px-3 inline-flex items-center justify-center rounded-xl text-cyber-foreground/80 hover:text-neon-cyan hover:bg-neon-cyan/10 transition-all font-mono text-sm"
                  >
                    {p}
                  </a>
                )}
              </span>
            ))}

          {current < totalPages ? (
            <a
              href={getPageHref(current + 1)}
              onClick={(e) => handlePageClick(e, current + 1)}
              className="px-3.5 py-2 rounded-xl text-xs font-mono text-cyber-muted-foreground hover:text-neon-cyan hover:bg-neon-cyan/10 transition-all flex items-center gap-1"
            >
              下一页
              <ChevronRight className="w-4 h-4" />
            </a>
          ) : (
            <button disabled className="px-3.5 py-2 rounded-xl text-xs font-mono text-cyber-muted-foreground/40 cursor-not-allowed flex items-center gap-1">
              下一页
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          <span className="ml-2 px-2 text-xs text-cyber-muted-foreground font-mono whitespace-nowrap">
            {current} / {totalPages} 页
          </span>
        </div>
      </div>
    )
  }

  return (
    <div data-initial-view={isDefault ? '' : undefined}>
      <div className="flex items-center justify-between mb-6">
        <span className="text-cyber-muted-foreground font-mono">
          {loading ? (
            <>
              正在加载工具列表…
            </>
          ) : search ? (
            <>
              <span className="text-neon-cyan">搜索</span> "<strong className="text-cyber-foreground">{search}</strong>"
              <span className="text-neon-green">找到 {view.total} 个工具</span>
            </>
          ) : (
            <>
              共 <strong className="text-cyber-foreground">{view.total}</strong> 个工具
            </>
          )}
        </span>
      </div>

      {loading ? (
        <SkeletonGrid />
      ) : errorKey === key ? (
        <div className="card-cyber text-center py-16">
          <p className="text-cyber-muted-foreground font-mono mb-4">加载失败，请稍后重试</p>
          <button
            onClick={() => {
              listCache.delete(key)
              listInflight.delete(key)
              setData(null)
              setReloadTick(t => t + 1)
            }}
            className="btn-cyber inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            重新加载
          </button>
        </div>
      ) : view.tools.length === 0 ? (
        <div className="text-center py-24">
          <div className="w-16 h-16 mx-auto mb-4 flex items-center justify-center rounded-2xl border border-neon-magenta/35 bg-neon-magenta/10">
            <Terminal className="w-10 h-10 text-neon-magenta" />
          </div>
          <h3 className="text-xl font-orbitron font-bold text-cyber-foreground mb-2 uppercase tracking-wider">
            没有找到相关工具
          </h3>
          <p className="text-cyber-muted-foreground font-mono">试试其他关键词，或浏览全部分类</p>
          <Link href="/tools" className="mt-6 inline-block btn-cyber">
            查看全部工具
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {view.tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}

      {renderPagination()}
    </div>
  )
}
