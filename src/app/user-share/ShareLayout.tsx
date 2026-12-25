'use client'

import { Children, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { LAYOUT_CHANGE_EVENT, parseLayout, type LayoutKey } from './layouts'

interface ShareLayoutProps {
  initialLayout: LayoutKey
  children: ReactNode
}

const GRID_CLASS: Record<Exclude<LayoutKey, 'horizontal'>, string> = {
  list: 'space-y-5',
  grid2: 'grid grid-cols-1 items-start gap-4 sm:grid-cols-2',
  grid3: 'grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-3',
  grid4: 'grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-4',
}

// 列表内容渲染：按用户选择的布局切换（单列/双列/三列/四列网格/横向翻阅）
export default function ShareLayout({ initialLayout, children }: ShareLayoutProps) {
  const [layout, setLayout] = useState<LayoutKey>(initialLayout)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setLayout(initialLayout)
  }, [initialLayout])

  useEffect(() => {
    const onChange = (e: Event) => {
      const next = parseLayout((e as CustomEvent<string>).detail)
      if (next) setLayout(next)
    }
    window.addEventListener(LAYOUT_CHANGE_EVENT, onChange)
    return () => window.removeEventListener(LAYOUT_CHANGE_EVENT, onChange)
  }, [])

  const count = Children.count(children)

  if (layout === 'horizontal') {
    const scrollPage = (dir: 1 | -1) => {
      const el = scrollRef.current
      if (!el) return
      el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.8), behavior: 'smooth' })
    }

    return (
      <div className={`share-layout share-layout-horizontal relative`}>
        <div
          ref={scrollRef}
          className="share-hscroll flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4"
        >
          {Children.map(children, (child, i) => (
            <div key={i} className="share-hitem snap-start">
              {child}
            </div>
          ))}
        </div>

        {/* 左右翻阅按钮 */}
        <button
          type="button"
          aria-label="向左翻阅"
          onClick={() => scrollPage(-1)}
          className="absolute left-1 top-[44%] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-cyber-border bg-cyber-card/95 text-cyber-foreground shadow-lg shadow-black/40 backdrop-blur transition-colors hover:border-neon-green/60 hover:text-neon-green sm:flex"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="向右翻阅"
          onClick={() => scrollPage(1)}
          className="absolute right-1 top-[44%] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-cyber-border bg-cyber-card/95 text-cyber-foreground shadow-lg shadow-black/40 backdrop-blur transition-colors hover:border-neon-green/60 hover:text-neon-green sm:flex"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <p className="mt-1 text-center font-mono text-[11px] text-cyber-muted-foreground">
          左右滑动或点箭头翻阅 · 共 {count} 条
        </p>
      </div>
    )
  }

  return (
    <div className={`share-layout share-layout-${layout} ${GRID_CLASS[layout]}`}>
      {children}
    </div>
  )
}
