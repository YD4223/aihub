'use client'

import { useSyncExternalStore } from 'react'

/**
 * 轻量 URL 查询参数状态（替代 useSearchParams）
 *
 * 目的：让页面在服务端/构建期保持完全静态（不读取 searchParams），
 * 筛选、排序、分页、Tab 切换全部在浏览器端完成，不触发额外的 RSC 请求。
 * 所有使用本 hook 的组件共享同一份快照，点击导航时同步更新。
 */

export type UrlQuery = Record<string, string>
export type QueryInput = Record<string, string | number | boolean | undefined | null>

const EMPTY_QUERY: UrlQuery = {}

let cachedSearch: string | null = null
let cachedQuery: UrlQuery = EMPTY_QUERY
const listeners = new Set<() => void>()

function parseQuery(search: string): UrlQuery {
  if (!search) return EMPTY_QUERY
  const result: UrlQuery = {}
  const params = new URLSearchParams(search)
  params.forEach((value, key) => {
    if (value !== '') result[key] = value
  })
  return result
}

function getSnapshot(): UrlQuery {
  const search = window.location.search
  if (search !== cachedSearch) {
    cachedSearch = search
    cachedQuery = parseQuery(search)
  }
  return cachedQuery
}

function getServerSnapshot(): UrlQuery {
  return EMPTY_QUERY
}

function emit() {
  // 首次交互/后退后移除“水合前隐藏默认视图”的标记，后续内容由组件状态接管
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('has-query')
  }
  listeners.forEach((listener) => listener())
}

function handlePopState() {
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) window.addEventListener('popstate', handlePopState)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('popstate', handlePopState)
  }
}

/** 读取当前 URL 查询参数（SSR 阶段为空对象，水合后自动同步真实参数） */
export function useUrlQuery(): UrlQuery {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** 用参数对象拼出相对 URL（省略空值） */
export function buildQueryUrl(pathname: string, next: QueryInput): string {
  const params = new URLSearchParams()
  for (const [key, raw] of Object.entries(next)) {
    if (raw === undefined || raw === null || raw === '' || raw === false) continue
    params.set(key, String(raw))
  }
  const qs = params.toString()
  return qs ? `${pathname}?${qs}` : pathname
}

/** 判断是否为普通左键点击（带修饰键时交给浏览器新开标签页） */
export function isPlainClick(event: {
  button?: number
  metaKey?: boolean
  ctrlKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
}): boolean {
  return (
    (event.button ?? 0) === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

/**
 * 客户端更新 URL 查询参数（不经过 Next 路由请求）。
 * 同步刷新 useUrlQuery 的所有订阅者，浏览器前进/后退通过 popstate 同步。
 */
export function navigateQuery(
  next: QueryInput,
  opts: { replace?: boolean; scroll?: boolean; pathname?: string } = {}
) {
  if (typeof window === 'undefined') return
  const pathname = opts.pathname || window.location.pathname
  const url = buildQueryUrl(pathname, next) + window.location.hash

  if (opts.replace) window.history.replaceState(null, '', url)
  else window.history.pushState(null, '', url)

  cachedSearch = window.location.search
  cachedQuery = parseQuery(cachedSearch)
  emit()

  if (opts.scroll !== false) {
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }
}
