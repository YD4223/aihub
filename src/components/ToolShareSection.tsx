'use client'

import { useState, useEffect, useRef } from 'react'
import {
  MessageCircle, Search, Clock, Loader2, Send, Zap, ChevronUp, ChevronDown
} from 'lucide-react'
import TurnstileWidget, { HoneypotInput } from '@/components/TurnstileWidget'
import { useFormGuard } from '@/lib/useFormGuard'

interface ToolShareSectionProps {
  toolId: number
  toolName: string
  toolSlug: string
  toolDesc: string
}

interface ShareComment {
  id: number
  content: string
  likes: number
  createdAt: string
  user: { id: number; username: string; avatarUrl: string | null; role?: string }
  replies?: ShareComment[]
  _count?: { replies: number }
}

type SortType = 'hot' | 'new'

function timeAgo(dateStr: string): string {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  if (diff < 2592000) return `${Math.floor(diff / 86400)} 天前`
  return new Date(dateStr).toLocaleDateString('zh-CN')
}

// 判断是否是 AI 助手
function isAIUser(username: string): boolean {
  return username?.trim() === 'AI助手'
}

function stringToColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const colors = ['#3B82F6', '#8B5CF6', '#EC4899', 'rgb(var(--accent-yellow-rgb))', '#10B981', '#EF4444', '#6366F1']
  return colors[Math.abs(hash) % colors.length]
}

export default function ToolShareSection({ toolId, toolName }: ToolShareSectionProps) {
  const guard = useFormGuard()
  // 评论状态
  const [comments, setComments] = useState<ShareComment[]>([])
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsTotal, setCommentsTotal] = useState(0)
  const [commentPage, setCommentPage] = useState(1)
  const [sortBy, setSortBy] = useState<SortType>('new')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [commentInput, setCommentInput] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [expandedComments, setExpandedComments] = useState<Set<number>>(new Set())
  const [showAllComments, setShowAllComments] = useState(false)

  const commentRef = useRef<HTMLTextAreaElement>(null)

  // 加载评论
  const loadComments = async (page = 1, reset = false) => {
    setCommentsLoading(true)
    try {
      const res = await fetch(`/api/tools/${toolId}/comments?page=${page}&limit=10`)
      if (res.ok) {
        const data = await res.json()
        const formattedComments = (data.comments || []).map((c: any) => {
          const isAI = c.userName?.trim() === 'AI助手'
          return {
            id: c.id,
            content: c.content,
            likes: 0,
            createdAt: c.createdAt,
            user: {
              id: c.userId,
              username: c.userName || '匿名用户',
              avatarUrl: isAI ? '/avatars/ai-lobster.svg' : c.userAvatarUrl,
              role: c.userRole
            }
          }
        })
        setComments(reset ? formattedComments : prev => [...prev, ...formattedComments])
        setCommentsTotal(data.total || 0)
        setCommentPage(page)
      }
    } catch {
      // 静默失败
    } finally {
      setCommentsLoading(false)
    }
  }

  useEffect(() => {
    loadComments(1, true)
  }, [sortBy, toolId])

  // 发表评论
  const submitComment = async () => {
    if (!commentInput.trim()) return
    const userStr = localStorage.getItem('user')
    if (!userStr) {
      alert('请先登录后再发表评论')
      return
    }
    const user = JSON.parse(userStr)
    setCommentSubmitting(true)
    try {
      const res = await fetch(`/api/tools/${toolId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: commentInput, userId: user.id, ...guard.guardFields() })
      })
      const data = await res.json()
      if (data.error) { alert(data.error); return }
      if (res.ok && data.comment) {
        const newComment: ShareComment = {
          id: data.comment.id,
          content: data.comment.content,
          likes: 0,
          createdAt: data.comment.createdAt,
          user: {
            id: data.comment.userId,
            username: data.comment.userName || '匿名用户',
            avatarUrl: data.comment.userAvatarUrl,
            role: data.comment.userRole
          }
        }
        setComments(prev => [newComment, ...prev])
        setCommentsTotal(prev => prev + 1)
        setCommentInput('')
      }
    } catch (error) {
      console.error('发表评论失败:', error)
    } finally {
      setCommentSubmitting(false)
      guard.resetGuard()
    }
  }

  // 过滤评论（本地搜索）
  const filteredComments = searchQuery
    ? comments.filter(c =>
        c.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.user.username.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : comments

  return (
    <div id="share-section" className="card-cyber mt-6">
      {/* 标题 — 可折叠 */}
      <div className="flex items-center justify-between gap-3 border-b border-cyber-border/70 px-5 py-4 sm:px-6">
        <button onClick={() => setCollapsed(!collapsed)} className="flex min-w-0 items-center gap-2.5 text-left">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-neon-cyan/25 bg-neon-cyan/10 text-neon-cyan">
            <MessageCircle className="h-4 w-4" />
          </span>
          <h2 className="font-orbitron text-lg font-bold text-cyber-foreground sm:text-xl">讨论区</h2>
          {commentsTotal > 0 && (
            <span className="rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-2 py-0.5 font-mono text-xs text-neon-cyan">
              {commentsTotal}
            </span>
          )}
        </button>
        <div className="flex flex-shrink-0 items-center gap-2">
          {!collapsed && (
            <>
              {/* 排序 */}
              <div className="flex items-center rounded-xl border border-cyber-border/70 bg-cyber-card/40 p-0.5">
                <button
                  onClick={() => setSortBy('new')}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors ${
                    sortBy === 'new' ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-cyber-muted-foreground hover:text-cyber-foreground'
                  }`}
                >
                  <Clock className="h-3 w-3" /> 最新
                </button>
              </div>
              {/* 搜索 */}
              <button
                onClick={() => setShowSearch(!showSearch)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                  showSearch
                    ? 'border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan'
                    : 'border-cyber-border/70 text-cyber-muted-foreground hover:text-neon-cyan'
                }`}
              >
                <Search className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-cyber-muted-foreground transition-colors hover:bg-cyber-muted/40 hover:text-cyber-foreground"
          >
            {collapsed ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* 折叠内容 */}
      {!collapsed && (
      <div className="p-5 sm:p-6">
        {/* 搜索框 */}
        {showSearch && (
          <div className="mb-4">
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="搜索评论..."
              className="input-cyber-flat w-full !py-2.5 text-sm font-mono"
            />
          </div>
        )}

        {/* 人机验证（配置 Cloudflare Turnstile 后显示） */}
        <HoneypotInput inputRef={guard.hpRef} />
        <TurnstileWidget
          onToken={guard.setTurnstileToken}
          resetKey={guard.turnstileResetKey}
          className="mb-3"
        />

        {/* 评论输入 */}
        <div className="mb-6">
          <textarea
            ref={commentRef}
            value={commentInput}
            onChange={e => setCommentInput(e.target.value)}
            placeholder={`分享你对 ${toolName} 的看法...`}
            className="input-cyber-flat h-20 w-full resize-none !p-3 text-sm font-mono"
          />
          <div className="mt-2.5 flex justify-end">
            <button
              onClick={submitComment}
              disabled={!commentInput.trim() || commentSubmitting}
              className="flex items-center gap-2 rounded-xl border border-transparent bg-gradient-to-r from-neon-cyan to-neon-green px-5 py-2.5 font-mono text-sm font-semibold text-cyber-background shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_20px_rgba(var(--accent-cyan-rgb),0.25)] transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {commentSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {commentSubmitting ? '发表中...' : '发表'}
            </button>
          </div>
        </div>

        {/* 评论列表 — 固定高度可滚动 */}
        <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1"
          style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--cyber-border) transparent' }}>
          {commentsLoading && comments.length === 0 ? (
            <div className="py-12 text-center">
              <Loader2 className="mx-auto mb-2 h-8 w-8 animate-spin text-neon-cyan" />
              <p className="font-mono text-sm text-cyber-muted-foreground">加载中...</p>
            </div>
          ) : filteredComments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-cyber-border/80 bg-cyber-card/30 px-6 py-12 text-center">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyber-border/70 bg-cyber-muted/30 text-cyber-muted-foreground">
                <MessageCircle className="h-5 w-5" />
              </span>
              <p className="font-mono text-sm text-cyber-muted-foreground">
                {searchQuery ? '没有匹配的评论' : '暂无评论，来聊聊你的看法吧'}
              </p>
            </div>
          ) : (
            <>
              {filteredComments.slice(0, showAllComments ? undefined : 5).map(comment => {
                const isLong = comment.content.length > 100
                const isExpanded = expandedComments.has(comment.id)
                return (
                <div key={comment.id} className="flex gap-3 rounded-xl border border-cyber-border/70 bg-cyber-card/40 p-4 backdrop-blur-sm transition-colors hover:border-neon-cyan/35">
                  {/* 头像 */}
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full border border-neon-cyan/30 bg-neon-cyan/10">
                    {comment.user.avatarUrl ? (
                      <img src={comment.user.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-orbitron text-xs font-bold" style={{ color: stringToColor(comment.user.username) }}>
                        {comment.user.username.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  {/* 内容 */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-mono text-sm font-medium ${comment.user.role === 'ADMIN' ? 'text-[#ffd700]' : 'text-cyber-foreground'}`}>{comment.user.username}</span>
                      {comment.user.role === 'ADMIN' && (
                        <span className="rounded-full bg-gradient-to-r from-yellow-400 to-amber-500 px-2 py-0.5 text-[10px] font-bold text-black">
                          👑 站长
                        </span>
                      )}
                      {isAIUser(comment.user.username) && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-neon-cyan to-neon-magenta px-2 py-0.5 font-mono text-[10px] font-bold text-cyber-background">
                          <Zap className="inline h-3 w-3" /> AI
                        </span>
                      )}
                      <span className="font-mono text-xs text-cyber-muted-foreground">{timeAgo(comment.createdAt)}</span>
                    </div>
                    <div className="mt-1">
                      <p className={`text-sm text-cyber-muted-foreground font-mono ${isLong && !isExpanded ? 'line-clamp-3' : ''}`}>
                        {comment.content}
                      </p>
                      {isLong && (
                        <button
                          onClick={() => setExpandedComments(prev => {
                            const next = new Set(prev)
                            isExpanded ? next.delete(comment.id) : next.add(comment.id)
                            return next
                          })}
                          className="text-xs text-neon-cyan hover:text-neon-magenta font-mono mt-1 transition-colors"
                        >
                          {isExpanded ? '收起' : '展开全部'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )})}
              {/* 折叠控制：默认只显示前5条 */}
              {!showAllComments && filteredComments.length > 5 && (
                <div className="text-center pt-4">
                  <button
                    onClick={() => setShowAllComments(true)}
                    className="rounded-xl border border-cyber-border/80 bg-cyber-card/50 px-6 py-2 font-mono text-sm text-neon-cyan backdrop-blur-sm transition-colors hover:border-neon-cyan/50 hover:text-neon-cyan"
                  >
                    查看全部 {filteredComments.length} 条评论 ↓
                  </button>
                </div>
              )}
              {showAllComments && filteredComments.length > 5 && (
                <div className="text-center pt-4">
                  <button
                    onClick={() => setShowAllComments(false)}
                    className="text-sm text-neon-cyan hover:text-neon-magenta font-mono transition-colors"
                  >
                    收起 ↑
                  </button>
                </div>
              )}
              {/* 加载更多 — 点击后自动展开全部 */}
              {comments.length < commentsTotal && (
                <div className="text-center pt-4">
                  <button
                    onClick={() => { loadComments(commentPage + 1); setShowAllComments(true) }}
                    disabled={commentsLoading}
                    className="text-sm text-neon-cyan hover:text-neon-magenta font-mono transition-colors"
                  >
                    {commentsLoading ? '加载中...' : '加载更多'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      )}
    </div>
  )
}
