'use client'

import { Search, ChevronDown } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import { useUrlQuery, navigateQuery } from '@/lib/use-url-query'

const sortOptions = [
  { value: '', label: '默认排序' },
  { value: 'stars', label: '热度最高' },
  { value: 'newest', label: '最新发布' },
  { value: 'upvotes', label: '评分最高' },
]

export default function ToolsSearchBar() {
  const router = useRouter()
  const urlQuery = useUrlQuery()
  const [searchText, setSearchText] = useState('')
  const [sortOpen, setSortOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // 显示提示并自动消失
  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  // URL 中已有搜索词时同步到输入框（水合后 / 前进后退时）
  useEffect(() => {
    setSearchText(urlQuery.search || '')
  }, [urlQuery.search])

  // URL 有 search 但未登录 → 提示后跳登录页
  useEffect(() => {
    if (urlQuery.search && !localStorage.getItem('user')) {
      showToast('请先登录后再使用搜索功能')
      const timer = setTimeout(() => router.replace('/login?redirect=/tools'), 1500)
      return () => clearTimeout(timer)
    }
  }, [urlQuery.search, router])

  // 点击外部关闭下拉
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setSortOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const buildNext = (overrides: Record<string, string | undefined>) => {
    const next: Record<string, string | undefined> = {
      category: urlQuery.category,
      source: urlQuery.source,
      sort: urlQuery.sort,
      search: urlQuery.search,
    }
    Object.entries(overrides).forEach(([k, v]) => {
      next[k] = v === undefined || v === '' ? undefined : v
    })
    // 搜索/排序变化时重置到第1页
    next.page = undefined
    return next
  }

  const handleSearch = () => {
    if (!localStorage.getItem('user')) {
      showToast('请先登录后再使用搜索功能')
      router.push('/login?redirect=/tools')
      return
    }
    // 搜索时清除分类、来源和排序，只保留搜索词
    const searchValue = searchText.trim()
    navigateQuery(searchValue ? { search: searchValue } : {})
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearch()
  }

  const handleSort = (value: string) => {
    navigateQuery(buildNext({ sort: value || undefined }))
    setSortOpen(false)
  }

  const currentSort = urlQuery.sort || ''
  const currentLabel = sortOptions.find(o => o.value === currentSort)?.label || '排序'

  return (
    <>
    <div className="flex gap-4 items-center">
      <div className="flex-1 relative">
        <Search
          className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neon-green cursor-pointer"
          onClick={handleSearch}
        />
        <input
          type="text"
          placeholder="搜索AI工具名称、功能、标签..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={handleKeyDown}
          className="input-cyber w-full"
        />
      </div>

      {/* 自定义排序下拉 */}
      <div className="relative flex-shrink-0" ref={dropdownRef}>
        <button
          onClick={() => setSortOpen(!sortOpen)}
          className="flex items-center gap-2 px-4 py-3 rounded-xl bg-cyber-card/55 backdrop-blur-md border border-cyber-border text-neon-green font-mono text-sm hover:border-neon-green/60 hover:shadow-neon-sm focus:border-neon-green focus:outline-none transition-all duration-200 cursor-pointer whitespace-nowrap min-w-[130px] shadow-[inset_0_1px_0_var(--glass-highlight)]"
        >
          <span className={currentSort ? 'text-neon-green' : 'text-cyber-muted-foreground'}>
            {currentLabel}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-neon-green transition-transform duration-200 ${sortOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {sortOpen && (
          <div className="absolute right-0 top-full mt-2 z-50 min-w-full rounded-xl overflow-hidden bg-cyber-card/95 backdrop-blur-xl border border-cyber-border shadow-[0_18px_48px_rgba(0,0,0,0.35)]">
            {sortOptions.map((opt, i) => (
              <button
                key={opt.value}
                onClick={() => handleSort(opt.value)}
                className={`w-full text-left px-4 py-2.5 font-mono text-sm transition-all duration-150
                  ${currentSort === opt.value
                    ? 'text-neon-green bg-neon-green/10 border-l-2 border-neon-green'
                    : 'text-cyber-foreground hover:bg-cyber-muted/40 hover:text-neon-green hover:pl-5'
                  }
                  ${i < sortOptions.length - 1 ? 'border-b border-cyber-border/40' : ''}
                `}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>

    {/* Toast 提示 */}
    {toast && (
      <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[100] animate-in fade-in slide-in-from-top-2 duration-300">
        <div className="bg-red-500/90 text-white px-6 py-3 clip-chamfer-sm shadow-[0_0_20px_rgba(var(--accent-red-rgb),0.3)] font-mono text-sm flex items-center gap-2 border border-red-400/30">
          <span>⚠</span>
          {toast}
        </div>
      </div>
    )}
    </>
  )
}
