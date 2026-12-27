import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface PageHeroProps {
  /** 顶部小标签，如 "AI TOOLBOX" */
  eyebrow?: string
  /** 主标题（可传 ReactNode 以便局部渐变） */
  title: ReactNode
  subtitle?: ReactNode
  icon?: LucideIcon
  /** 居中布局（列表/榜单类页面） */
  align?: 'left' | 'center'
  /** 右侧插槽：搜索框、统计卡等 */
  children?: ReactNode
  /** 紧凑高度 */
  compact?: boolean
}

/**
 * 全站统一页头：极光氛围 + 渐变发丝底线 + 玻璃图标徽章。
 * 纯展示组件（Server Component），不增加客户端 JS。
 */
export default function PageHero({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  align = 'left',
  children,
  compact = false,
}: PageHeroProps) {
  const centered = align === 'center'

  return (
    <section className={`relative overflow-hidden ${compact ? 'py-10 md:py-12' : 'py-12 md:py-16'}`}>
      {/* 极光氛围（纯 CSS 光晕） */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="page-aurora page-aurora-a" />
        <div className="page-aurora page-aurora-b" />
      </div>
      {/* 底部发丝光带 */}
      <div className="hero-horizon" aria-hidden="true" />

      <div className={`relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${centered ? 'text-center' : ''}`}>
        <div className={centered ? 'max-w-3xl mx-auto' : 'flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8'}>
          <div className={centered ? '' : 'min-w-0'}>
            {eyebrow && (
              <div className={`flex items-center gap-2.5 mb-4 ${centered ? 'justify-center' : ''}`}>
                {Icon && (
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyber-border/80 bg-cyber-card/50 backdrop-blur-md shadow-neon-sm">
                    <Icon className="w-4 h-4 text-neon-cyan" />
                  </span>
                )}
                <span className="text-xs md:text-sm font-mono uppercase tracking-[0.28em] text-neon-cyan">
                  {eyebrow}
                </span>
              </div>
            )}
            <h1 className="font-orbitron font-black tracking-tight text-cyber-foreground text-3xl md:text-5xl leading-[1.12]">
              {title}
            </h1>
            {subtitle && (
              <p className={`mt-4 text-cyber-muted-foreground font-mono text-sm md:text-base leading-relaxed max-w-2xl ${centered ? 'mx-auto' : ''}`}>
                {subtitle}
              </p>
            )}
          </div>
          {children && <div className="min-w-0">{children}</div>}
        </div>
      </div>
    </section>
  )
}
