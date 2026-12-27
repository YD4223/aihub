'use client'

import { useEffect, useState } from 'react'
import { TrendingUp, TrendingDown, Minus, X } from 'lucide-react'

interface TrendData {
  date: string
  upvotes: number
  viewCount: number
  stars: number
  rank?: number
}

interface TrendChartProps {
  toolId: number
  toolName: string
  onClose: () => void
}

export default function TrendChart({ toolId, toolName, onClose }: TrendChartProps) {
  const [data, setData] = useState<TrendData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isMock, setIsMock] = useState(false)

  useEffect(() => {
    fetchTrendData()
  }, [toolId])

  const fetchTrendData = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/trends?toolId=${toolId}&days=7`)
      const result = await response.json()
      
      if (response.ok) {
        setData(result.data)
        setIsMock(result.isMock || false)
      } else {
        setError(result.error || '获取数据失败')
      }
    } catch (err) {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  // 计算趋势
  const calculateTrend = () => {
    if (data.length < 2) return { direction: 'flat', percentage: 0 }
    
    const first = data[0].viewCount
    const last = data[data.length - 1].viewCount
    const change = last - first
    const percentage = first > 0 ? (change / first) * 100 : 0
    
    return {
      direction: change > 0 ? 'up' : change < 0 ? 'down' : 'flat',
      percentage: Math.abs(percentage).toFixed(1)
    }
  }

  // 生成 SVG 路径
  const generatePath = () => {
    if (data.length === 0) return ''
    
    const maxViews = Math.max(...data.map(d => d.viewCount))
    const minViews = Math.min(...data.map(d => d.viewCount))
    const range = maxViews - minViews || 1
    
    const width = 400
    const height = 120
    const padding = 10
    
    const points = data.map((d, i) => {
      const x = (i / (data.length - 1)) * (width - padding * 2) + padding
      const y = height - padding - ((d.viewCount - minViews) / range) * (height - padding * 2)
      return `${x},${y}`
    })
    
    return `M ${points.join(' L ')}`
  }

  // 生成区域填充路径
  const generateAreaPath = () => {
    if (data.length === 0) return ''
    
    const maxViews = Math.max(...data.map(d => d.viewCount))
    const minViews = Math.min(...data.map(d => d.viewCount))
    const range = maxViews - minViews || 1
    
    const width = 400
    const height = 120
    const padding = 10
    
    const points = data.map((d, i) => {
      const x = (i / (data.length - 1)) * (width - padding * 2) + padding
      const y = height - padding - ((d.viewCount - minViews) / range) * (height - padding * 2)
      return `${x},${y}`
    })
    
    return `M ${points[0]} L ${points.join(' L ')} L ${points[points.length - 1].split(',')[0]},${height} L ${padding},${height} Z`
  }

  const trend = calculateTrend()

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-cyber-border/70 bg-cyber-card/90 shadow-[inset_0_1px_0_var(--glass-highlight),0_24px_64px_rgba(0,0,0,0.45)] backdrop-blur-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cyber-border/70 p-5">
          <div>
            <h3 className="font-orbitron text-lg font-bold text-cyber-foreground">
              {toolName}
            </h3>
            <p className="mt-1 font-mono text-sm text-cyber-muted-foreground">
              近7天热度趋势
              {isMock && <span className="ml-2 text-neon-yellow">(演示数据)</span>}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-cyber-muted-foreground transition-colors hover:border-cyber-border/70 hover:bg-cyber-muted/40 hover:text-cyber-foreground"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {loading ? (
            <div className="h-40 flex items-center justify-center">
              <div className="animate-pulse text-cyber-muted-foreground font-mono">
                加载中...
              </div>
            </div>
          ) : error ? (
            <div className="h-40 flex items-center justify-center text-red-400 font-mono">
              {error}
            </div>
          ) : data.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-cyber-muted-foreground font-mono">
              暂无数据
            </div>
          ) : (
            <>
              {/* Stats */}
              <div className="flex items-center gap-6 mb-6">
                <div className="flex items-center gap-2">
                  {trend.direction === 'up' ? (
                    <TrendingUp className="w-5 h-5 text-neon-green" />
                  ) : trend.direction === 'down' ? (
                    <TrendingDown className="w-5 h-5 text-red-400" />
                  ) : (
                    <Minus className="w-5 h-5 text-cyber-muted-foreground" />
                  )}
                  <span className={`font-orbitron font-bold text-lg ${
                    trend.direction === 'up' ? 'text-neon-green' :
                    trend.direction === 'down' ? 'text-red-400' :
                    'text-cyber-muted-foreground'
                  }`}>
                    {trend.direction === 'up' ? '+' : ''}{trend.percentage}%
                  </span>
                </div>
                <div className="text-sm text-cyber-muted-foreground font-mono">
                  当前热度: <span className="text-neon-magenta font-bold">{data[data.length - 1]?.viewCount?.toLocaleString() || 0}</span>
                </div>
              </div>

              {/* Chart */}
              <div className="relative h-32 mb-4">
                <svg 
                  viewBox="0 0 400 120" 
                  className="w-full h-full"
                  preserveAspectRatio="none"
                >
                  {/* Grid lines */}
                  {[0, 1, 2, 3].map(i => (
                    <line
                      key={i}
                      x1="0"
                      y1={30 * i}
                      x2="400"
                      y2={30 * i}
                      style={{ stroke: 'var(--cyber-border)', opacity: 0.7 }}
                      strokeWidth="1"
                    />
                  ))}

                  {/* Area fill */}
                  <path
                    d={generateAreaPath()}
                    fill="url(#gradient)"
                    opacity="0.3"
                  />

                  {/* Line */}
                  <path
                    d={generatePath()}
                    fill="none"
                    style={{ stroke: trend.direction === 'up' ? 'rgb(var(--accent-primary-rgb))' : trend.direction === 'down' ? 'rgb(var(--accent-red-rgb))' : 'rgb(var(--accent-cyan-rgb))' }}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Gradient */}
                  <defs>
                    <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop 
                        offset="0%" 
                        style={{ stopColor: trend.direction === 'up' ? 'rgb(var(--accent-primary-rgb))' : trend.direction === 'down' ? 'rgb(var(--accent-red-rgb))' : 'rgb(var(--accent-cyan-rgb))' }}
                        stopOpacity="0.5"
                      />
                      <stop 
                        offset="100%" 
                        style={{ stopColor: trend.direction === 'up' ? 'rgb(var(--accent-primary-rgb))' : trend.direction === 'down' ? 'rgb(var(--accent-red-rgb))' : 'rgb(var(--accent-cyan-rgb))' }}
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {/* Data points */}
                  {data.map((d, i) => {
                    const maxViews = Math.max(...data.map(d => d.viewCount))
                    const minViews = Math.min(...data.map(d => d.viewCount))
                    const range = maxViews - minViews || 1
                    const x = (i / (data.length - 1)) * 380 + 10
                    const y = 110 - ((d.viewCount - minViews) / range) * 100
                    
                    return (
                      <circle
                        key={i}
                        cx={x}
                        cy={y}
                        r="4"
                        style={{
                          fill: 'var(--cyber-background)',
                          stroke: trend.direction === 'up' ? 'rgb(var(--accent-primary-rgb))' : trend.direction === 'down' ? 'rgb(var(--accent-red-rgb))' : 'rgb(var(--accent-cyan-rgb))',
                        }}
                        strokeWidth="2"
                      />
                    )
                  })}
                </svg>
              </div>

              {/* Date labels */}
              <div className="flex justify-between text-xs text-cyber-muted-foreground font-mono">
                {data.filter((_, i) => i % 2 === 0).map((d, i) => (
                  <span key={i}>
                    {d.date.slice(5)}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-cyber-border/70 bg-cyber-muted/20 px-5 py-3">
          <p className="text-center font-mono text-xs text-cyber-muted-foreground">
            数据每日自动更新 · 热度基于浏览量计算
          </p>
        </div>
      </div>
    </div>
  )
}
