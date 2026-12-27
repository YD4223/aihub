'use client'

import { 
  MessageSquare, 
  Image, 
  Video, 
  Music, 
  Code, 
  FileText, 
  Search,
  Sparkles,
  Briefcase,
  GraduationCap,
  Github,
  Lock,
  LucideIcon
} from 'lucide-react'
import { useUrlQuery, navigateQuery, isPlainClick } from '@/lib/use-url-query'

const STORAGE_KEY = 'aihub_category_filter'

// 图标映射
const iconMap: Record<string, LucideIcon> = {
  'MessageSquare': MessageSquare,
  'Image': Image,
  'Video': Video,
  'Music': Music,
  'Code': Code,
  'FileText': FileText,
  'Search': Search,
  'Briefcase': Briefcase,
  'GraduationCap': GraduationCap,
  'Github': Github,
  'Lock': Lock,
  'Sparkles': Sparkles,
}

// 默认图标
const defaultIcon = Sparkles

interface Category {
  id: number
  name: string
  slug: string
  description?: string | null
  icon?: string | null
}

interface CategoryItem {
  id: string
  name: string
  slug: string
  type: 'category' | 'source'
  icon: string
}

interface CategoryFilterProps {
  categories: Category[]
}

// 根据 slug 获取默认图标
function getDefaultIconForSlug(slug: string): string {
  const map: Record<string, string> = {
    'chat': 'MessageSquare',
    'image': 'Image',
    'video': 'Video',
    'audio': 'Music',
    'code': 'Code',
    'writing': 'FileText',
    'search': 'Search',
    'office': 'Briefcase',
    'education': 'GraduationCap',
  }
  return map[slug] || 'Sparkles'
}

function buildCategoryList(categories: Category[]): CategoryItem[] {
  const list: CategoryItem[] = [
    { id: 'all', name: '全部', slug: '', type: 'category', icon: 'Sparkles' },
    { id: 'opensource', name: '开源免费', slug: 'opensource', type: 'source', icon: 'Github' },
    { id: 'closedsource', name: '非开源', slug: 'closedsource', type: 'source', icon: 'Lock' },
  ]
  categories.forEach((cat) => {
    list.push({
      id: String(cat.id),
      name: cat.name,
      slug: cat.slug,
      type: 'category',
      icon: cat.icon || getDefaultIconForSlug(cat.slug),
    })
  })
  return list
}

/** 计算某个筛选项对应的 URL 与 localStorage 状态（纯函数，渲染期不写存储） */
function resolveTarget(cat: CategoryItem, currentCategory: string, currentSource: string) {
  const next: Record<string, string> = {}

  if (cat.slug === '') {
    return { href: '/tools', next, category: 'all', source: 'all', clear: true }
  }

  if (cat.type === 'source') {
    next.source = cat.slug
    if (currentCategory && currentCategory !== 'all') next.category = currentCategory
    const qs = new URLSearchParams(next).toString()
    return { href: `/tools?${qs}`, next, category: currentCategory, source: cat.slug, clear: false }
  }

  next.category = cat.slug
  if (currentSource && currentSource !== 'all') next.source = currentSource
  const qs = new URLSearchParams(next).toString()
  return { href: `/tools?${qs}`, next, category: cat.slug, source: currentSource, clear: false }
}

export default function CategoryFilter({ categories }: CategoryFilterProps) {
  const query = useUrlQuery()
  const currentCategory = query.category || 'all'
  const currentSource = query.source || 'all'
  const categoryList = buildCategoryList(categories)

  const isActive = (cat: CategoryItem) => {
    if (cat.type === 'source') return currentSource === cat.slug
    if (cat.slug === '') return currentCategory === 'all' && currentSource === 'all'
    return currentCategory === cat.slug && currentSource === 'all'
  }

  const handleClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    target: ReturnType<typeof resolveTarget>
  ) => {
    if (!isPlainClick(e)) return
    e.preventDefault()
    try {
      if (target.clear) localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, JSON.stringify({ category: target.category, source: target.source }))
    } catch {}
    navigateQuery(target.next, { pathname: '/tools' })
  }

  return (
    <div className="sticky top-16 z-30 border-b border-cyber-border/60 bg-cyber-background/60 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 py-3.5 overflow-x-auto scrollbar-hide">
          {categoryList.map((cat) => {
            const Icon = iconMap[cat.icon || 'Sparkles'] || defaultIcon
            const active = isActive(cat)
            const isSourceFilter = cat.type === 'source'
            const target = resolveTarget(cat, currentCategory, currentSource)

            return (
              <a
                key={cat.id}
                href={target.href}
                onClick={(e) => handleClick(e, target)}
                className={`
                  flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-mono tracking-wide whitespace-nowrap
                  rounded-full border transition-all duration-200
                  ${active 
                    ? isSourceFilter
                      ? 'bg-gradient-to-r from-neon-green to-neon-cyan text-cyber-background border-transparent shadow-neon font-semibold'
                      : 'bg-gradient-to-r from-neon-cyan to-neon-green text-cyber-background border-transparent shadow-neon-tertiary font-semibold'
                    : isSourceFilter
                      ? 'bg-cyber-card/50 text-neon-green/90 border-neon-green/25 backdrop-blur-md hover:border-neon-green/60 hover:bg-neon-green/10'
                      : 'bg-cyber-card/50 text-cyber-muted-foreground border-cyber-border/70 backdrop-blur-md hover:border-neon-cyan/50 hover:text-neon-cyan hover:bg-cyber-card/70'
                  }
                `}
              >
                <Icon className="w-3.5 h-3.5" />
                {cat.name}
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}
