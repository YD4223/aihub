import { Search, Inbox, FileQuestion } from 'lucide-react'

interface EmptyStateProps {
  type?: 'search' | 'data' | 'error'
  title?: string
  description?: string
  action?: React.ReactNode
}

const icons = {
  search: Search,
  data: Inbox,
  error: FileQuestion,
}

const defaults = {
  search: {
    title: '没有找到相关工具',
    description: '换个关键词试试，或者浏览全部工具',
  },
  data: {
    title: '暂无数据',
    description: '该分类下暂时没有工具，去看看其他分类吧',
  },
  error: {
    title: '出错了',
    description: '请稍后重试',
  },
}

export default function EmptyState({
  type = 'data',
  title,
  description,
  action,
}: EmptyStateProps) {
  const Icon = icons[type]
  const defaultText = defaults[type]

  return (
    <div className="relative flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="relative mb-5">
        <div className="absolute -inset-4 rounded-full bg-neon-cyan/10 blur-xl" aria-hidden="true" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-cyber-border/80 bg-cyber-card/60 backdrop-blur-md shadow-neon-sm">
          <Icon className="w-9 h-9 text-neon-cyan/80" />
        </div>
      </div>
      <h3 className="text-lg font-orbitron font-bold text-cyber-foreground mb-2">
        {title || defaultText.title}
      </h3>
      <p className="text-cyber-muted-foreground max-w-sm mb-6 font-mono text-sm leading-relaxed">
        {description || defaultText.description}
      </p>
      {action}
    </div>
  )
}
