'use client'

import { useState } from 'react'
import Link from 'next/link'

interface CategoryCardData {
  name: string
  icon: string
  count: number | string
  href: string
  color: string
}

function CategoryCard({ name, icon, count, href, color }: CategoryCardData) {
  const colorMap: Record<string, { text: string; tile: string; halo: string }> = {
    green: { text: 'text-neon-green', tile: 'border-neon-green/30 bg-neon-green/10', halo: 'from-neon-green/15' },
    magenta: { text: 'text-neon-magenta', tile: 'border-neon-magenta/30 bg-neon-magenta/10', halo: 'from-neon-magenta/15' },
    cyan: { text: 'text-neon-cyan', tile: 'border-neon-cyan/30 bg-neon-cyan/10', halo: 'from-neon-cyan/15' },
    yellow: { text: 'text-neon-yellow', tile: 'border-neon-yellow/30 bg-neon-yellow/10', halo: 'from-neon-yellow/15' },
  }

  const colors = colorMap[color] || colorMap.green

  return (
    <Link
      href={href}
      className="card-cyber group relative p-6"
    >
      <div className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${colors.halo} to-transparent blur-2xl opacity-50 transition-opacity duration-500 group-hover:opacity-100`} />
      <div className={`relative flex h-11 w-11 items-center justify-center rounded-xl border text-2xl mb-4 transition-transform duration-300 group-hover:scale-105 ${colors.tile}`}>
        {icon}
      </div>
      <div className={`relative font-orbitron font-bold ${colors.text} group-hover:text-cyber-foreground transition-colors`}>
        {name}
      </div>
      <div className="relative text-sm text-cyber-muted-foreground font-mono mt-1">
        {Number(count) > 0 ? `${count} 个工具` : '即将上线'}
      </div>
    </Link>
  )
}

export default function CategoryGridClient({ categories }: { categories: CategoryCardData[] }) {
  const [showAll, setShowAll] = useState(false)
  const INITIAL = 10
  const displayed = showAll ? categories : categories.slice(0, INITIAL)

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 px-1">
        {displayed.map((cat) => (
          <CategoryCard key={cat.name} {...cat} />
        ))}
      </div>
      {categories.length > INITIAL && !showAll && (
        <div className="text-center mt-8">
          <button
            onClick={() => setShowAll(true)}
            className="px-6 py-2.5 rounded-xl border border-neon-cyan/40 text-neon-cyan font-mono text-sm
                       transition-all duration-300 hover:bg-neon-cyan/10 hover:border-neon-cyan
                       hover:shadow-neon-sm"
          >
            [+ 加载更多分类]
          </button>
        </div>
      )}
      {showAll && (
        <div className="text-center mt-8">
          <button
            onClick={() => {
              setShowAll(false)
              // 收起后滚动到分类区域顶部，避免页面跳动
              document.getElementById('categories-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            className="px-6 py-2.5 rounded-xl border border-neon-cyan/40 text-neon-cyan font-mono text-sm
                       transition-all duration-300 hover:bg-neon-cyan/10 hover:border-neon-cyan
                       hover:shadow-neon-sm"
          >
            [- 收起分类]
          </button>
        </div>
      )}
    </>
  )
}
