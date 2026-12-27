'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import { createPortal } from 'react-dom'
import { useExpToast } from '@/components/ExpToast'
import { 
  Heart, MessageCircle, Share2, Send, MoreHorizontal,
  Smile, Image as ImageIcon, AtSign, Hash, ThumbsUp,
  Trash2, Flag, Bookmark, Link2, Check, X,
  ChevronDown, ChevronUp, CornerDownRight, Loader2, Zap,
  Globe, Github, Eye, ArrowUpRight, Gift, Clock, Trophy, Users
} from 'lucide-react'
import ReportModal from './ReportModal'
import Avatar from './Avatar'
import { getShareImages } from '@/lib/share-image'
import TurnstileWidget, { HoneypotInput } from '@/components/TurnstileWidget'
import { useFormGuard } from '@/lib/useFormGuard'
import {
  getUserLikedTools,
  getUserFavoriteShares,
  getUserAchievementCount,
  invalidateUserStatusCache,
  queueShareView,
} from '@/lib/share-card-client'

interface UserShareCardProps {
  share: {
    id: number
    content: string
    images: string | null
    video: string | null
    likes: number
    viewCount: number
    status: string
    type: string
    tags: string | null
    createdAt: Date
    tool: {
      id: number | null
      name: string
      slug: string | null
      shortDesc: string | null
      description: string | null
      websiteUrl: string | null
      githubUrl: string | null
      logoUrl: string | null
      tags: string | null
      viewCount: number
      category: { name: string; slug: string } | null
    } | null
    user: {
      id: number
      username: string
      avatarUrl: string | null
      role?: string
    }
    _count: {
      comments: number
    }
    pinnedUntil?: string | null
    lotteryPrize?: string | null
    lotteryEndsAt?: string | Date | null
    lotteryWinnerCount?: number | null
    lotteryDrawnAt?: string | Date | null
    lotteryEntryCount?: number
    lotteryJoined?: boolean
    lotteryWinners?: Array<{ id: number; username: string; avatarUrl?: string | null }>
  }
}

interface Comment {
  id: number
  user: { 
    id: number
    name: string
    avatar: string
    role?: string
  }
  content: string
  time: string
  timestamp: number
  likes: number
  isLiked?: boolean
  images?: string[]
  replies?: Comment[]
  replyTo?: { id: number; name: string }
}

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '😡', '🎉', '🔥', '👏', '🤔', '👌', '🙏', '💯', '✨', '📌', '😍', '🥳', '🤯', '👀', '💪']

const HOT_TOPICS = ['#使用体验', '#功能建议', '#同类对比', '#价格讨论', '#求推荐', '#踩坑分享']

// 判断是否是 AI 助手（使用宽松匹配，去除空格）
function isAIUser(name: string): boolean {
  return name?.trim() === 'AI助手'
}

export default function UserShareCard({ share }: UserShareCardProps) {
  const { tool, user } = share
  const guard = useFormGuard()
  const isPinned = share.pinnedUntil && new Date(share.pinnedUntil) > new Date()
  const isAdmin = user.role === 'ADMIN'
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false)
  const { showExpToast } = useExpToast()
  const [isLiked, setIsLiked] = useState(false)
  const [isFavorited, setIsFavorited] = useState(false)
  const [likeCount, setLikeCount] = useState(share.likes)
  const [comment, setComment] = useState('')
  const [comments, setComments] = useState<Comment[]>([])
  const [showEmoji, setShowEmoji] = useState(false)
  const [uploadedImages, setUploadedImages] = useState<string[]>([])
  const [showShareMenu, setShowShareMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [isLoadingComments, setIsLoadingComments] = useState(false)
  const [replyTo, setReplyTo] = useState<{ id: number; name: string } | null>(null)
  const [expandedReplies, setExpandedReplies] = useState<Set<number>>(new Set())
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [visibleCount, setVisibleCount] = useState(5)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [achievementCount, setAchievementCount] = useState(0)

  // 抽奖状态
  const isLottery = share.type === 'lottery'
  const [lotteryJoined, setLotteryJoined] = useState(Boolean(share.lotteryJoined))
  const [lotteryEntryCount, setLotteryEntryCount] = useState(Number(share.lotteryEntryCount || 0))
  const [lotteryDrawnAt, setLotteryDrawnAt] = useState<string | Date | null>(share.lotteryDrawnAt || null)
  const [lotteryWinners, setLotteryWinners] = useState<Array<{ id: number; username: string; avatarUrl?: string | null }>>(share.lotteryWinners || [])
  const [joiningLottery, setJoiningLottery] = useState(false)
  const [lotteryError, setLotteryError] = useState('')
  const [lotteryNow, setLotteryNow] = useState(0)
  const lotterySettleRequestedRef = useRef(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const commentInputRef = useRef<HTMLTextAreaElement>(null)
  const shareMenuRef = useRef<HTMLDivElement>(null)
  const commentsRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const statusLoadedRef = useRef(false)
  
  // 解析分享图片（base64 自动转为代理 URL）
  const shareImages = getShareImages(share.id, share.images)

  // 格式化时间
  const [timeText, setTimeText] = useState('')
  
  const formatTime = (dateStr: string | Date) => {
    const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)
    
    if (minutes < 1) return '刚刚'
    if (minutes < 60) return `${minutes}分钟前`
    if (hours < 24) return `${hours}小时前`
    if (days < 30) return `${days}天前`
    return date.toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })
  }

  useEffect(() => {
    setTimeText(formatTime(share.createdAt))
  }, [share.createdAt])

  // 抽奖倒计时（每秒刷新；首屏 SSR 不渲染倒计时，避免水合不一致）
  useEffect(() => {
    if (!isLottery) return
    setLotteryNow(Date.now())
    const timer = setInterval(() => setLotteryNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [isLottery])

  // 到达开奖时间后自动拉取结算结果（服务端到点自动开奖）
  useEffect(() => {
    if (!isLottery || lotteryDrawnAt) return
    const endsMs = share.lotteryEndsAt ? new Date(share.lotteryEndsAt).getTime() : 0
    if (!endsMs || lotteryNow === 0 || lotteryNow < endsMs) return
    if (lotterySettleRequestedRef.current) return
    lotterySettleRequestedRef.current = true
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/shares/${share.id}/lottery`)
        if (!res.ok) return
        const data = await res.json()
        if (cancelled) return
        if (data.drawn) {
          setLotteryDrawnAt(data.drawnAt)
          setLotteryWinners(data.winners || [])
        }
        if (data.joined) setLotteryJoined(true)
        if (typeof data.entryCount === 'number') setLotteryEntryCount(data.entryCount)
      } catch {}
    })()
    return () => {
      cancelled = true
    }
  }, [isLottery, lotteryNow, lotteryDrawnAt, share.id, share.lotteryEndsAt])

  const handleJoinLottery = async () => {
    if (joiningLottery || lotteryJoined) return
    setJoiningLottery(true)
    setLotteryError('')
    try {
      const res = await fetch(`/api/shares/${share.id}/lottery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (res.status === 401) {
        window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname + window.location.search)
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        // 已截止或已开奖：刷新一次真实状态
        try {
          const stRes = await fetch(`/api/shares/${share.id}/lottery`)
          if (stRes.ok) {
            const st = await stRes.json()
            if (st.joined) setLotteryJoined(true)
            if (typeof st.entryCount === 'number') setLotteryEntryCount(st.entryCount)
            if (st.drawn) {
              setLotteryDrawnAt(st.drawnAt)
              setLotteryWinners(st.winners || [])
            }
          }
        } catch {}
        setLotteryError(data.error || '参与失败，请稍后重试')
        return
      }
      setLotteryJoined(true)
      if (typeof data.entryCount === 'number') setLotteryEntryCount(data.entryCount)
    } catch {
      setLotteryError('网络错误，请稍后重试')
    } finally {
      setJoiningLottery(false)
    }
  }

  const formatLotteryDate = (v: string | Date) =>
    new Date(v).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })

  const formatRemain = (ms: number) => {
    const total = Math.max(0, Math.floor(ms / 1000))
    const d = Math.floor(total / 86400)
    const h = Math.floor((total % 86400) / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    return d > 0 ? `${d}天${h}小时` : `${pad(h)}:${pad(m)}:${pad(s)}`
  }

  // 从数据库加载评论 + 记录浏览
  useEffect(() => {
    if (isCommentModalOpen) {
      loadComments()
    }
  }, [isCommentModalOpen])

  // 初次加载时从服务器加载收藏/点赞状态（整页共享缓存，同一用户只请求一次，不和用户操作抢数据）
  useEffect(() => {
    const loadInitialStatus = async () => {
      const userStr = localStorage.getItem('user')
      if (!userStr) return
      let userData: any
      try {
        userData = JSON.parse(userStr)
      } catch {
        return
      }
      if (!userData?.id) return
      try {
        const [favData, likesData] = await Promise.all([
          getUserFavoriteShares(userData.id),
          getUserLikedTools(userData.id),
        ])
        if (statusLoadedRef.current) return
        if (favData) {
          setIsFavorited(favData.shares?.some((s: any) => s.id === share.id) || false)
        }
        if (likesData) {
          const targetToolId = share.tool?.id || (-1 - share.id)
          setIsLiked(likesData.likes?.some((t: any) => t.id === targetToolId) || false)
        }
        statusLoadedRef.current = true
      } catch (e) {
        statusLoadedRef.current = true
      }
    }
    loadInitialStatus()
  }, [share.id, share.tool])

  // 记录浏览：多张卡片合并成一次批量请求（省函数调用）
  useEffect(() => {
    queueShareView(share.id)
  }, [share.id])

  // 加载评论
  const loadComments = async () => {
    setIsLoadingComments(true)
    try {
      const res = await fetch(`/api/shares/${share.id}/comments`)
      if (res.ok) {
        const data = await res.json()
        const allComments: Comment[] = []
        const replyMap = new Map<number, Comment[]>()
        
        data.comments.forEach((c: any) => {
          const isAI = c.userName?.trim() === 'AI助手'
          const comment: Comment = {
            id: c.id,
            user: { 
              id: c.userId || 0,
              name: c.userName || '匿名用户',
              role: c.userRole || c.role || undefined,
              avatar: isAI ? '/avatars/ai-lobster.svg' : (c.userAvatarUrl || '')
            },
            content: c.content,
            time: formatTime(c.createdAt),
            timestamp: new Date(c.createdAt).getTime(),
            likes: c.likes || 0,
            isLiked: false,
            replies: []
          }
          
          if (c.parentId) {
            comment.replyTo = { 
              id: c.parentId, 
              name: c.parentUserName || '未知用户' 
            }
          }
          
          allComments.push(comment)
        })
        
        const mainComments: Comment[] = []
        
        allComments.forEach(comment => {
          if (!comment.replyTo) {
            mainComments.push(comment)
          }
        })
        
        allComments.forEach(comment => {
          if (comment.replyTo) {
            const parentComment = mainComments.find(c => c.id === comment.replyTo!.id)
            
            if (parentComment) {
              if (!replyMap.has(parentComment.id)) {
                replyMap.set(parentComment.id, [])
              }
              replyMap.get(parentComment.id)!.push(comment)
            }
          }
        })
        
        mainComments.forEach(mainComment => {
          const replies = replyMap.get(mainComment.id) || []
          replies.sort((a, b) => a.timestamp - b.timestamp)
          mainComment.replies = replies
        })
        
        setComments(mainComments)
      }
    } catch (error) {
      console.error('加载评论失败:', error)
    } finally {
      setIsLoadingComments(false)
    }
  }

  // 点击外部关闭分享菜单
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(event.target as Node)) {
        setShowShareMenu(false)
      }
    }
    if (showShareMenu) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showShareMenu])

  // 点赞分享
  const handleLike = () => {
    const userStr = localStorage.getItem('user')
    if (!userStr) {
      if (confirm('请先登录后再点赞，是否跳转到登录页面？')) {
        window.location.href = '/login'
      }
      return
    }
    const user = JSON.parse(userStr)
    
    // 标记已操作，防止初始加载结果覆盖
    statusLoadedRef.current = true
    
    const toolId = share.tool?.id || (-1 - share.id)
    const toolData = share.tool ? {
      id: share.tool.id,
      slug: share.tool.slug,
      name: share.tool.name,
      description: share.tool.shortDesc || share.tool.description,
      iconUrl: share.tool.logoUrl,
      websiteUrl: share.tool.websiteUrl || '',
      category: share.tool.category?.name || '未分类',
    } : {
      id: toolId,
      slug: 'share-' + share.id,
      name: '分享',
      description: '',
      iconUrl: null,
      websiteUrl: '',
      category: ''
    }
    
    // 乐观更新：立即切换 UI
    setIsLiked(!isLiked)
    setLikeCount(prev => isLiked ? Math.max(0, prev - 1) : prev + 1)
    const btn = document.getElementById(`like-btn-${share.id}`)
    if (!isLiked) {
      btn?.classList.add('scale-125')
      setTimeout(() => btn?.classList.remove('scale-125'), 200)
    }
    window.dispatchEvent(new Event('localStorageChange'))
    
    // 发请求，API返回后用真实数据纠正
    fetch('/api/user/likes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, toolId, toolData, shareId: share.id })
    }).then(res => res.json()).then(data => {
      if (data.error) { alert(data.error); return }
      setIsLiked(data.liked)
      if (data.likes !== undefined) setLikeCount(data.likes)
      if (user?.id) invalidateUserStatusCache(user.id)
    }).catch(() => {})
  }

  // 获取用户的成就数量（整页共享缓存：同一用户只请求一次）
  useEffect(() => {
    const uid = typeof user?.id === 'number' ? user.id : parseInt(String(user?.id || ''))
    if (!uid) return
    let cancelled = false
    getUserAchievementCount(uid).then(count => {
      if (!cancelled) setAchievementCount(count)
    })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  // 收藏分享
  const handleFavorite = () => {
    const userStr = localStorage.getItem('user')
    if (!userStr) {
      if (confirm('请先登录后再收藏，是否跳转到登录页面？')) {
        window.location.href = '/login'
      }
      return
    }
    const userData = JSON.parse(userStr)
    
    const shareData = {
      id: share.id,
      content: share.content,
      images: share.images,
      createdAt: share.createdAt,
      tool: tool || null,
      user: user,
    }
    
    fetch('/api/user/favorite-shares', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: userData.id, shareId: share.id, shareData })
    }).then(() => invalidateUserStatusCache(userData.id)).catch(() => {})

    setIsFavorited(!isFavorited)
    window.dispatchEvent(new Event('localStorageChange'))
  }

  // 发表评论
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  const submitComment = async () => {
    if (!comment.trim() && uploadedImages.length === 0) return
    if (isSubmitting) return
    
    const userStr = localStorage.getItem('user')
    if (!userStr) {
      if (confirm('请先登录后再发表评论，是否跳转到登录页面？')) {
        window.location.href = '/login'
      }
      return
    }
    const currentUser = JSON.parse(userStr)
    
    setIsSubmitting(true)
    
    try {
      const res = await fetch(`/api/shares/${share.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          content: comment, 
          userId: currentUser.id,
          parentId: replyTo ? replyTo.id : null,
          ...guard.guardFields()
        })
      })
      
      const data = await res.json()
      if (data.error) { alert(data.error); return }
      
      const newComment: Comment = {
        id: data.comment.id,
          user: { 
            id: currentUser.id,
            name: data.comment.userName || currentUser.username || '匿名用户', 
            avatar: data.comment.userAvatarUrl || currentUser.avatarUrl || '👤' 
          },
          content: comment,
          time: '刚刚',
          timestamp: Date.now(),
          likes: 0,
          isLiked: false,
          images: uploadedImages.length > 0 ? uploadedImages : undefined,
          replyTo: replyTo ? { id: replyTo.id, name: data.comment.parentUserName || replyTo.name } : undefined
        }
        
        if (replyTo) {
          setComments(prev => prev.map(c => {
            if (c.id === replyTo.id) {
              return {
                ...c,
                replies: [...(c.replies || []), newComment]
              }
            }
            return c
          }))
        } else {
          setComments(prev => [newComment, ...prev])
        }
        setVisibleCount(prev => Math.max(prev, 1))
        setComment('')
        setUploadedImages([])
        setShowEmoji(false)
        setReplyTo(null)
        showExpToast(10, '+10 EXP 评论奖励')
    } catch (error) {
      console.error('发表评论失败:', error)
    } finally {
      setIsSubmitting(false)
      guard.resetGuard()
    }
  }

  // 点赞评论
  const toggleCommentLike = async (commentId: number) => {
    const userStr = localStorage.getItem('user')
    if (!userStr) {
      if (confirm('请先登录后再点赞，是否跳转到登录页面？')) {
        window.location.href = '/login'
      }
      return
    }
    
    const currentUser = JSON.parse(userStr)
    
    try {
      const res = await fetch(`/api/comments/${commentId}/like`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      })
      if (res.ok) {
        setComments(prev => prev.map(c => {
          if (c.id === commentId) {
            return {
              ...c,
              likes: c.isLiked ? c.likes - 1 : c.likes + 1,
              isLiked: !c.isLiked
            }
          }
          return c
        }))
      }
    } catch (error) {
      console.error('点赞失败:', error)
    }
  }

  // 删除评论
  const deleteComment = async (commentId: number) => {
    const userStr = localStorage.getItem('user')
    if (!userStr) {
      if (confirm('请先登录后再操作，是否跳转到登录页面？')) {
        window.location.href = '/login'
      }
      return
    }
    
    if (!confirm('确定要删除这条评论吗？')) return
    
    try {
      const res = await fetch(`/api/comments/${commentId}`, { method: 'DELETE' })
      if (res.ok) {
        setComments(prev => prev.filter(c => c.id !== commentId))
      }
    } catch (error) {
      console.error('删除评论失败:', error)
    }
  }

  // 回复评论
  const handleReply = (commentItem: Comment) => {
    const userStr = localStorage.getItem('user')
    if (!userStr) {
      if (confirm('请先登录后再回复，是否跳转到登录页面？')) {
        window.location.href = '/login'
      }
      return
    }
    
    setReplyTo({ id: commentItem.id, name: commentItem.user.name })
    commentInputRef.current?.focus()
  }

  // 取消回复
  const cancelReply = () => {
    setReplyTo(null)
  }

  // 添加表情
  const addEmoji = (emoji: string) => {
    setComment(prev => prev + emoji)
    commentInputRef.current?.focus()
  }

  // 添加话题
  const addTopic = (topic: string) => {
    setComment(prev => prev + ' ' + topic + ' ')
    commentInputRef.current?.focus()
  }

  // 图片上传
  const MAX_IMAGES = 4
  
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    
    const currentCount = uploadedImages.length
    const remainingSlots = MAX_IMAGES - currentCount
    
    if (remainingSlots <= 0) {
      alert(`最多只能上传 ${MAX_IMAGES} 张图片`)
      return
    }
    
    const filesToProcess = Array.from(files).slice(0, remainingSlots)
    
    if (files.length > remainingSlots) {
      alert(`已选择 ${files.length} 张图片，但只能再上传 ${remainingSlots} 张`)
    }
    
    filesToProcess.forEach(file => {
      const reader = new FileReader()
      reader.onload = (e) => {
        setUploadedImages(prev => [...prev, e.target?.result as string])
      }
      reader.readAsDataURL(file)
    })
  }

  // 删除图片
  const removeImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index))
  }

  // 复制链接
  const copyLink = async () => {
    const url = tool 
      ? `${window.location.origin}/tools/${tool.slug}`
      : `${window.location.origin}/user-share`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
    setShowShareMenu(false)
  }

  // 系统分享
  const systemShare = async () => {
    const url = tool 
      ? `${window.location.origin}/tools/${tool.slug}`
      : `${window.location.origin}/user-share`
    if (navigator.share) {
      try {
        await navigator.share({
          title: tool?.name || '用户分享',
          text: tool?.shortDesc || tool?.name || share.content.slice(0, 100),
          url: url
        })
        return
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url)
      alert('链接已复制到剪贴板！')
    } catch {
      const input = document.createElement('input')
      input.value = url
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      alert('链接已复制到剪贴板！')
    }
    setShowShareMenu(false)
  }

  // 解析标签
  const parseTags = (tags: string | null): string[] => {
    if (!tags) return []
    return tags.split(',').map(t => t.trim()).filter(Boolean)
  }

  // 切换回复展开
  const toggleReplies = (commentId: number) => {
    setExpandedReplies(prev => {
      const next = new Set(prev)
      if (next.has(commentId)) {
        next.delete(commentId)
      } else {
        next.add(commentId)
      }
      return next
    })
  }

  // 加载更多评论
  const loadMore = () => {
    setIsLoadingMore(true)
    setTimeout(() => {
      setVisibleCount(prev => prev + 5)
      setIsLoadingMore(false)
    }, 300)
  }

  const typeBadge = share.type === 'tool'
    ? { label: '分享了工具', cls: 'border-amber-400/40 bg-amber-400/10 text-amber-300' }
    : share.type === 'tech_share'
      ? { label: '技术分享', cls: 'border-neon-magenta/40 bg-neon-magenta/10 text-neon-magenta' }
      : share.type === 'qa_help'
        ? { label: '问答求助', cls: 'border-amber-400/40 bg-amber-400/10 text-amber-300' }
        : share.type === 'lottery'
          ? { label: '抽奖活动', cls: 'border-amber-400/40 bg-amber-400/10 text-amber-300' }
          : { label: '生活动态', cls: 'border-neon-green/40 bg-neon-green/10 text-neon-green' }

  return (
    <div
      className={`share-card group relative overflow-hidden rounded-2xl border bg-cyber-card transition-all duration-300 ${
        isPinned
          ? 'border-amber-400/50 shadow-[0_0_28px_rgba(255,196,0,0.08)]'
          : 'border-cyber-border hover:border-neon-green/35 hover:shadow-[0_10px_36px_rgba(0,0,0,0.28)]'
      }`}
    >
      {/* 头部 - 分享者信息 */}
      <div className="share-card-header flex items-start gap-3 px-5 pt-5 sm:px-6">
          {/* 头像 - 可点击跳转到用户主页 */}
          <div className="share-card-avatar flex-shrink-0">
            <Avatar
              userId={user.id}
              username={user.username}
              avatarUrl={user.avatarUrl}
              size="lg"
              linkable
              showOnline
              isAI={isAIUser(user.username)}
              badgeCount={achievementCount || undefined}
            />
          </div>
          
          <div className="min-w-0 flex-1">
            <div className="share-card-title-row flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={`share-card-username text-[15px] font-bold leading-none ${isAdmin ? 'text-amber-300' : 'text-cyber-foreground'}`}>{user.username}</span>
              {isAdmin && (
                <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-md bg-gradient-to-r from-amber-300 to-orange-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-black">
                  👑 站长
                </span>
              )}
              <span className={`share-card-type inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-none ${typeBadge.cls}`}>
                {typeBadge.label}
              </span>
              {isPinned && (
                <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-300">📌 置顶</span>
              )}
            </div>
            <div className="share-card-meta mt-1.5 flex items-center gap-2 font-mono text-xs text-cyber-muted-foreground">
              <span>{timeText || new Date(share.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })}</span>
              <span className="h-1 w-1 rounded-full bg-cyber-muted-foreground/40"></span>
              <span>公开</span>
            </div>
          </div>
          
          {/* 更多操作 */}
          <div className="relative" ref={shareMenuRef}>
            <button
              onClick={() => setShowShareMenu(!showShareMenu)}
              aria-label="更多操作"
              className="-mr-1 flex h-8 w-8 items-center justify-center rounded-lg text-cyber-muted-foreground transition-colors hover:bg-cyber-muted hover:text-cyber-foreground"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
            
            {showShareMenu && (
              <div className="absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-xl border border-cyber-border bg-cyber-card py-1.5 shadow-xl shadow-black/40">
                <button
                  onClick={copyLink}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-cyber-foreground transition-colors hover:bg-cyber-muted font-mono"
                >
                  {copied ? <Check className="w-4 h-4 text-neon-green" /> : <Link2 className="w-4 h-4 text-cyber-muted-foreground" />}
                  {copied ? '已复制链接' : '复制链接'}
                </button>
                <button
                  onClick={systemShare}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-cyber-foreground transition-colors hover:bg-cyber-muted font-mono"
                >
                  <Share2 className="w-4 h-4 text-cyber-muted-foreground" />
                  分享到...
                </button>
                <button
                  onClick={handleFavorite}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-cyber-foreground transition-colors hover:bg-cyber-muted font-mono"
                >
                  <Bookmark className={`w-4 h-4 ${isFavorited ? 'fill-current text-neon-yellow' : 'text-cyber-muted-foreground'}`} />
                  {isFavorited ? '已收藏' : '收藏'}
                </button>
                <div className="my-1 border-t border-cyber-border"></div>
                <button
                  onClick={() => {
                    const userStr = localStorage.getItem('user')
                    if (!userStr) {
                      if (confirm('请先登录后再举报，是否跳转到登录页面？')) {
                        window.location.href = '/login'
                      }
                      return
                    }
                    setShowReportModal(true)
                    setShowShareMenu(false)
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-neon-red transition-colors hover:bg-neon-red/10 font-mono"
                >
                  <Flag className="w-4 h-4" />
                  举报内容
                </button>
              </div>
            )}
          </div>
      </div>

      {/* 抽奖面板：独立于正文区固定展示，参与按钮与中奖名单不会被裁剪 */}
      {isLottery && (() => {
        const endsMs = share.lotteryEndsAt ? new Date(share.lotteryEndsAt).getTime() : 0
        const isDrawn = Boolean(lotteryDrawnAt)
        const isEnded = endsMs > 0 && lotteryNow > 0 && lotteryNow >= endsMs
        const remainMs = endsMs > 0 ? endsMs - (lotteryNow || endsMs) : 0
        return (
          <div className="share-card-lottery-slot flex-shrink-0 px-5 pt-4 sm:px-6">
            <div className="share-lottery rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Gift className="h-3.5 w-3.5" />
                    抽奖 · {isDrawn ? '已开奖' : isEnded ? '开奖中' : '进行中'}
                  </div>
                  <div className="mt-1 truncate text-[15px] font-bold text-cyber-foreground" title={share.lotteryPrize || '神秘奖品'}>
                    🎁 {share.lotteryPrize || '神秘奖品'}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-cyber-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {lotteryEntryCount} 人参与
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {share.lotteryEndsAt
                        ? isDrawn
                          ? `已开奖${lotteryDrawnAt ? ' · ' + formatLotteryDate(lotteryDrawnAt) : ''}`
                          : isEnded
                            ? '等待开奖'
                            : lotteryNow > 0
                              ? `距开奖 ${formatRemain(remainMs)}`
                              : `${formatLotteryDate(share.lotteryEndsAt)} 开奖`
                        : '开奖时间待定'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleJoinLottery}
                  disabled={joiningLottery || lotteryJoined || isDrawn || isEnded}
                  aria-label={isDrawn || isEnded ? '抽奖已结束' : lotteryJoined ? '已参与抽奖' : '立即参与抽奖'}
                  className={`flex-shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-mono text-xs font-bold transition-all ${
                    isDrawn || isEnded
                      ? 'cursor-not-allowed border border-cyber-border bg-cyber-muted/50 text-cyber-muted-foreground'
                      : lotteryJoined
                        ? 'cursor-default border border-neon-green/40 bg-neon-green/10 text-neon-green'
                        : 'bg-amber-400 text-[#1a1200] shadow-[0_0_16px_rgba(251,191,36,0.25)] hover:brightness-110'
                  }`}
                >
                  {joiningLottery ? '参与中...' : lotteryJoined ? '✓ 已参与' : isDrawn ? '已开奖' : isEnded ? '已截止' : '立即参与'}
                </button>
              </div>
              {isDrawn && (
                <div className="mt-2 border-t border-amber-400/20 pt-2 font-mono text-[11px] text-cyber-muted-foreground">
                  {lotteryWinners.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Trophy className="h-3 w-3" />
                        中奖：
                      </span>
                      {lotteryWinners.map((w) => (
                        <span
                          key={w.id}
                          className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 font-bold text-amber-300"
                        >
                          @{w.username}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span>本期无人参与，暂无中奖者</span>
                  )}
                </div>
              )}
              {lotteryError && <div className="mt-2 font-mono text-[11px] text-neon-red">{lotteryError}</div>}
            </div>
          </div>
        )
      })()}

      {/* 正文区 */}
      <div className="share-card-body px-5 pb-5 pt-4 sm:px-6">
        <p className="share-card-content whitespace-pre-wrap break-words text-[15px] leading-[1.8] text-cyber-foreground/90">
          {share.content}
        </p>

        {/* 分享话题标签 */}
        {share.tags && parseTags(share.tags).length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {parseTags(share.tags).map((tag, i) => (
              <span
                key={i}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neon-cyan/25 bg-neon-cyan/10 px-2.5 py-1 font-mono text-xs text-neon-cyan/90 transition-colors hover:border-neon-cyan/60 hover:bg-neon-cyan/15 hover:text-neon-cyan"
                onClick={(e) => {
                  e.stopPropagation()
                  // 跳转到标签搜索结果页
                  window.location.href = `/user-share?search=${encodeURIComponent(tag)}`
                }}
              >
                # {tag}
              </span>
            ))}
          </div>
        )}
        
        {/* 分享图片 */}
        {shareImages.length > 0 && (
          <div className={`share-card-media mt-4 grid gap-2 overflow-hidden rounded-xl ${
            shareImages.length === 1 ? 'grid-cols-1' : 
            shareImages.length === 2 ? 'grid-cols-2' : 
            'grid-cols-3'
          }`}>
            {shareImages.map((img, idx) => (
              <div 
                key={idx} 
                className={`group/img relative cursor-pointer overflow-hidden bg-black/40 ${
                  shareImages.length === 1 ? 'aspect-video' : 'aspect-square'
                }`}
                onClick={() => setPreviewImage(img)}
              >
                <img 
                  src={img} 
                  alt="" 
                  className="h-full w-full object-cover transition-transform duration-500 group-hover/img:scale-[1.04]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover/img:opacity-100" />
              </div>
            ))}
          </div>
        )}
        
        {/* 分享视频 */}
        {share.video && (
          <div className="mt-4">
            <div className="share-card-media relative max-w-md overflow-hidden rounded-xl border border-cyber-border bg-black shadow-lg">
              <video 
                ref={videoRef}
                src={share.video} 
                controls
                preload="metadata"
                playsInline
                className="w-full max-h-80 object-contain"
                poster={shareImages[0] || ''}
                onLoadedMetadata={(e) => {
                  const video = e.currentTarget
                  video.muted = false
                }}
              />
              {/* 视频标签 */}
              <div className="absolute left-3 top-3 flex items-center gap-1 rounded-md border border-neon-green/30 bg-black/70 px-2 py-1 font-mono text-[11px] font-medium text-neon-green backdrop-blur-sm">
                <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                </svg>
                视频
              </div>
            </div>
          </div>
        )}
        
      </div>

      {/* 关联的工具卡片：独立于正文区，固定完整展示官网 / GitHub 入口 */}
      {tool && (
        <div className="share-card-tool-slot flex-shrink-0">
          <div className="share-card-tool group/tool mt-4 rounded-xl border border-cyber-border bg-cyber-background/60 p-4 transition-colors duration-300 hover:border-amber-400/45">
            <div className="flex items-start gap-3.5">
              {tool.slug ? (
                <Link href={`/tools/${tool.slug}`} className="flex-shrink-0">
                  <div
                    className="relative z-10 flex h-12 w-12 items-center justify-center rounded-xl font-orbitron text-lg font-bold text-cyber-background transition-transform duration-300 group-hover/tool:scale-105"
                    style={{
                      background: `linear-gradient(135deg, ${stringToColor(tool.name)} 0%, ${adjustColor(stringToColor(tool.name), -40)} 100%)`,
                      boxShadow: `0 0 0 2px ${stringToColor(tool.name)}33, 0 0 18px ${stringToColor(tool.name)}26`,
                    }}
                  >
                    {tool.name.charAt(0).toUpperCase()}
                  </div>
                </Link>
              ) : (
                <a
                  href={tool.websiteUrl?.replace(/^http:\/\//i, 'https://') || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-shrink-0"
                >
                  <div
                    className="relative z-10 flex h-12 w-12 items-center justify-center rounded-xl font-orbitron text-lg font-bold text-cyber-background transition-transform duration-300 hover:scale-105"
                    style={{
                      background: `linear-gradient(135deg, ${stringToColor(tool.name)} 0%, ${adjustColor(stringToColor(tool.name), -40)} 100%)`,
                      boxShadow: `0 0 0 2px ${stringToColor(tool.name)}33, 0 0 18px ${stringToColor(tool.name)}26`,
                    }}
                  >
                    {tool.name.charAt(0).toUpperCase()}
                  </div>
                </a>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {tool.slug ? (
                    <Link href={`/tools/${tool.slug}`} className="group/link inline-flex items-center gap-1">
                      <h3 className="truncate font-orbitron text-[15px] font-bold text-cyber-foreground transition-colors hover:text-amber-300">
                        {tool.name}
                      </h3>
                      <ArrowUpRight className="h-3.5 w-3.5 text-cyber-muted-foreground opacity-0 transition-opacity group-hover/link:opacity-100" />
                    </Link>
                  ) : (
                    <a
                      href={tool.websiteUrl?.replace(/^http:\/\//i, 'https://') || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group/link inline-flex items-center gap-1.5"
                    >
                      <h3 className="truncate font-orbitron text-[15px] font-bold text-cyber-foreground transition-colors hover:text-amber-300">
                        {tool.name}
                      </h3>
                      <span className="share-tool-badge shrink-0 whitespace-nowrap rounded-md border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[10px] leading-none text-amber-300">
                        用户提交
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-cyber-muted-foreground opacity-0 transition-opacity group-hover/link:opacity-100" />
                    </a>
                  )}
                </div>

                <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-cyber-muted-foreground">
                  {tool.shortDesc || tool.description || '暂无描述'}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {tool.category && (
                    <span className="rounded-md border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                      {tool.category.name}
                    </span>
                  )}
                  {parseTags(tool.tags).slice(0, 3).map(tag => (
                    <span key={tag} className="rounded-md border border-cyber-border bg-cyber-muted/60 px-2 py-0.5 text-[11px] text-cyber-muted-foreground">
                      {tag}
                    </span>
                  ))}
                </div>

                {(toExternalUrl(tool.websiteUrl) || toExternalUrl(tool.githubUrl)) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {toExternalUrl(tool.websiteUrl) && (
                      <a
                        href={toExternalUrl(tool.websiteUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="打开官网"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1.5 font-mono text-xs font-semibold text-neon-cyan transition-colors hover:border-neon-cyan/70 hover:bg-neon-cyan/20"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        官网
                      </a>
                    )}
                    {toExternalUrl(tool.githubUrl) && (
                      <a
                        href={toExternalUrl(tool.githubUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="打开 GitHub"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyber-border bg-cyber-muted/60 px-2.5 py-1.5 font-mono text-xs font-semibold text-cyber-foreground transition-colors hover:border-amber-400/60 hover:text-amber-300"
                      >
                        <Github className="h-3.5 w-3.5" />
                        GitHub
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 操作栏 */}
      <div className="share-card-actions flex items-center justify-between gap-2 border-t border-cyber-border/70 px-3 py-2.5 sm:px-4">
        <div className="flex flex-nowrap items-center gap-0.5 sm:gap-1">
          {/* 点赞 */}
          <button
            id={`like-btn-${share.id}`}
            onClick={handleLike}
            aria-pressed={isLiked}
            className={`flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 font-mono text-[13px] font-medium transition-colors ${
              isLiked
                ? 'bg-neon-red/10 text-neon-red'
                : 'text-cyber-muted-foreground hover:bg-neon-red/10 hover:text-neon-red'
            }`}
          >
            <Heart className={`h-[18px] w-[18px] ${isLiked ? 'scale-110 fill-current' : ''} transition-transform`} />
            <span>{likeCount > 0 ? likeCount : '点赞'}</span>
          </button>

          {/* 评论 */}
          <button
            onClick={() => { guard.resetGuard(); guard.markFormStart(); setIsCommentModalOpen(true) }}
            className="flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 font-mono text-[13px] font-medium text-cyber-muted-foreground transition-colors hover:bg-neon-green/10 hover:text-neon-green"
          >
            <MessageCircle className="h-[18px] w-[18px]" />
            <span>{Number(share._count.comments || 0) > 0 ? share._count.comments : '评论'}</span>
          </button>

          {/* 分享 */}
          <button
            onClick={systemShare}
            className="flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 font-mono text-[13px] font-medium text-cyber-muted-foreground transition-colors hover:bg-cyber-muted hover:text-cyber-foreground"
          >
            <Share2 className="h-[18px] w-[18px]" />
            <span>分享</span>
          </button>
        </div>

        {/* 浏览量 */}
        <div className="share-card-views flex flex-shrink-0 items-center gap-1.5 pr-1 font-mono text-xs text-cyber-muted-foreground">
          <Eye className="h-3.5 w-3.5" />
          <span>{share.viewCount?.toLocaleString() || 0} 浏览</span>
        </div>
      </div>

      {/* 评论弹窗 */}
      {isCommentModalOpen && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 flex items-center justify-center p-4 bg-black/80 animate-in fade-in duration-200"
          style={{ zIndex: 99999 }}
          onClick={() => setIsCommentModalOpen(false)}
        >
          <div 
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyber-border bg-cyber-card shadow-2xl shadow-black/50"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 弹窗头部 */}
            <div className="px-6 py-4 border-b border-cyber-border flex items-center justify-between bg-cyber-card/50 backdrop-blur-sm flex-shrink-0">
              <div className="flex items-center gap-3">
                <MessageCircle className="w-5 h-5 text-neon-green" />
                <span className="text-lg font-bold text-cyber-foreground font-orbitron">
                  {comments.length > 0 ? `${comments.length} 条评论` : '评论'}
                </span>
              </div>
              <button 
                onClick={() => setIsCommentModalOpen(false)}
                className="p-2 hover:bg-cyber-muted transition-colors"
                style={{ clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))' }}
              >
                <X className="w-5 h-5 text-cyber-muted-foreground" />
              </button>
            </div>
            
            {/* 评论列表 */}
            <div className="flex-1 overflow-y-auto scrollbar-thin px-6 py-4 max-h-[50vh]">
            {isLoadingComments ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex flex-col items-center gap-3 text-cyber-muted-foreground">
                  <div className="w-10 h-10 border-2 border-cyber-border border-t-neon-green animate-spin"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                  />
                  <span className="text-sm font-mono">加载评论中...</span>
                </div>
              </div>
            ) : comments.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-20 h-20 bg-cyber-muted flex items-center justify-center mx-auto mb-4"
                  style={{ clipPath: 'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))' }}
                >
                  <MessageCircle className="w-10 h-10 text-cyber-border" />
                </div>
                <p className="text-cyber-muted-foreground font-medium font-mono">还没有评论</p>
                <p className="text-cyber-border text-sm mt-1 font-mono">来说两句吧，分享你的想法</p>
              </div>
            ) : (
              <div className="space-y-4">
                {comments.slice(0, visibleCount).map((item, index) => (
                  <div 
                    key={item.id} 
                    className="group animate-in fade-in slide-in-from-bottom-2 duration-300"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    {/* 主评论 */}
                    <div className="flex gap-3">
                      {/* 头像 */}
                      {item.user.avatar === '/avatars/ai-lobster.svg' ? (
                        <img 
                          src="/avatars/ai-lobster.svg"
                          alt="AI"
                          className="w-10 h-10 flex-shrink-0 shadow-sm cursor-pointer hover:scale-105 transition-transform object-cover"
                          style={{ 
                            clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))'
                          }}
                        />
                      ) : item.user.avatar && (item.user.avatar.startsWith('/') || item.user.avatar.startsWith('data:')) ? (
                        <img 
                          src={item.user.avatar}
                          alt={item.user.name}
                          className="w-10 h-10 flex-shrink-0 shadow-sm cursor-pointer hover:scale-105 transition-transform object-cover"
                          style={{ 
                            clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))'
                          }}
                        />
                      ) : (
                        <div 
                          className="w-10 h-10 flex items-center justify-center text-sm font-medium text-cyber-background flex-shrink-0 shadow-sm cursor-pointer hover:scale-105 transition-transform font-orbitron"
                          style={{ 
                            background: `linear-gradient(135deg, ${stringToColor(item.user.name)} 0%, ${adjustColor(stringToColor(item.user.name), -30)} 100%)`,
                            clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))'
                          }}
                        >
                          {item.user.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      
                      {/* 评论内容区 */}
                      <div className="flex-1 min-w-0">
                        {/* 用户名和标签 */}
                        <div className="flex items-center gap-2 mb-1">
                          {isAIUser(item.user.name) ? (
                            <span className="inline-flex items-center gap-1 text-sm font-bold font-orbitron"
                              style={{ color: '#c084fc' }}>
                              <Zap className="w-3 h-3 text-purple-400" />
                              {item.user.name}
                            </span>
                          ) : (
                            <span className="text-sm font-bold text-cyber-foreground font-orbitron">{item.user.name}</span>
                          )}
                          {item.user.name === user.username && !isAIUser(item.user.name) && (
                            <span 
                              className="px-1.5 py-0.5 bg-neon-green text-cyber-background text-[10px] font-medium"
                              style={{ clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))' }}
                            >
                              作者
                            </span>
                          )}
                          {item.user.role === 'ADMIN' && !isAIUser(item.user.name) && (
                            <span 
                              className="px-1.5 py-0.5 text-[10px] font-bold"
                              style={{ 
                                background: 'linear-gradient(135deg, #ffd700, #ff8c00)',
                                color: '#000',
                                clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))'
                              }}
                            >
                              👑 站长
                            </span>
                          )}
                        </div>
                        
                        {/* 评论内容 */}
                        <div className="text-sm text-cyber-foreground leading-relaxed break-words font-mono">
                          {item.replyTo ? (
                            <span>
                              回复 <span className="text-neon-green font-semibold">@{item.replyTo.name}</span>：{item.content}
                            </span>
                          ) : (
                            item.content
                          )}
                        </div>
                        
                        {/* 图片 */}
                        {item.images && item.images.length > 0 && (
                          <div className="flex gap-2 mt-2">
                            {item.images.map((img, idx) => (
                              <img 
                                key={idx} 
                                src={img} 
                                alt="" 
                                className="w-20 h-20 object-cover border border-cyber-border hover:opacity-90 cursor-pointer transition-opacity"
                                style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                              />
                            ))}
                          </div>
                        )}
                        
                        {/* 操作栏 */}
                        <div className="flex items-center gap-4 mt-2">
                          <span className="text-xs text-cyber-muted-foreground font-mono">{item.time}</span>
                          <button 
                            onClick={() => handleReply(item)}
                            className="text-xs font-semibold text-cyber-muted-foreground hover:text-neon-green transition-colors font-mono"
                          >
                            回复
                          </button>
                          <button 
                            onClick={() => toggleCommentLike(item.id)}
                            className={`text-xs font-semibold flex items-center gap-1 transition-colors font-mono ${item.isLiked ? 'text-neon-red' : 'text-cyber-muted-foreground hover:text-neon-red'}`}
                          >
                            <Heart className={`w-3 h-3 ${item.isLiked ? 'fill-current' : ''}`} />
                            {item.likes > 0 && item.likes}
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    {/* 回复列表 */}
                    {item.replies && item.replies.length > 0 && (
                      <div className="ml-11 mt-2">
                        {!expandedReplies.has(item.id) ? (
                          /* 折叠状态 */
                          <button 
                            onClick={() => toggleReplies(item.id)}
                            className="flex items-center gap-1 text-xs text-cyber-muted-foreground hover:text-neon-green font-medium py-1 group font-mono"
                          >
                            <span className="w-8 h-[1px] bg-cyber-border group-hover:bg-neon-green transition-colors"></span>
                            <span>展开 {item.replies.length} 条回复</span>
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          /* 展开状态 */
                          <div className="space-y-2 animate-in fade-in duration-200">
                            {item.replies.map((reply) => (
                              <div key={reply.id} className="flex gap-2 group">
                                {/* 小头像 */}
                                {reply.user.avatar === '/avatars/ai-lobster.svg' ? (
                                  <img 
                                    src="/avatars/ai-lobster.svg"
                                    alt="AI"
                                    className="w-6 h-6 flex-shrink-0 mt-0.5 cursor-pointer hover:scale-105 transition-transform object-cover"
                                    style={{ 
                                      clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))'
                                    }}
                                  />
                                ) : (
                                  <div 
                                    className="w-6 h-6 flex items-center justify-center text-[10px] font-medium text-cyber-background flex-shrink-0 mt-0.5 font-orbitron"
                                    style={{ 
                                      background: `linear-gradient(135deg, ${stringToColor(reply.user.name)} 0%, ${adjustColor(stringToColor(reply.user.name), -30)} 100%)`,
                                      clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))'
                                    }}
                                  >
                                    {reply.user.name.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                
                                {/* 回复内容 */}
                                <div 
                                  className="flex-1 min-w-0 bg-cyber-muted px-3 py-2 group-hover:bg-cyber-muted transition-colors"
                                  style={{ clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))' }}
                                >
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {isAIUser(reply.user.name) ? (
                                      <span className="inline-flex items-center gap-1 text-xs font-semibold font-orbitron"
                                        style={{ color: '#c084fc' }}>
                                        <Zap className="w-3 h-3 text-purple-400" />
                                        {reply.user.name}
                                      </span>
                                    ) : (
                                      <span className="text-xs font-semibold text-cyber-foreground font-orbitron">{reply.user.name}</span>
                                    )}
                                    {reply.user.name === 'admin' && !isAIUser(reply.user.name) && (
                                      <span 
                                        className="px-1 py-0 bg-neon-red text-cyber-background text-[9px] font-medium"
                                        style={{ clipPath: 'polygon(0 0, calc(100% - 1px) 0, 100% 1px, 100% 100%, 1px 100%, 0 calc(100% - 1px))' }}
                                      >
                                        管理员
                                      </span>
                                    )}
                                    <span 
                                      className="text-[10px] text-neon-green bg-neon-green/10 px-1.5 py-0.5 border border-neon-green/30"
                                      style={{ clipPath: 'polygon(0 0, calc(100% - 1px) 0, 100% 1px, 100% 100%, 1px 100%, 0 calc(100% - 1px))' }}
                                    >
                                      回复 @{item.user.name}
                                    </span>
                                    <span className="text-xs text-cyber-muted-foreground font-mono">{reply.time}</span>
                                  </div>
                                  <p className="text-sm text-cyber-foreground mt-0.5 font-mono">{reply.content}</p>
                                </div>
                              </div>
                            ))}
                            
                            {/* 收起按钮 */}
                            <button 
                              onClick={() => toggleReplies(item.id)}
                              className="flex items-center gap-1 text-xs text-cyber-muted-foreground hover:text-neon-green font-medium py-1 group font-mono"
                            >
                              <span className="w-8 h-[1px] bg-cyber-border group-hover:bg-neon-green transition-colors"></span>
                              <span>收起回复</span>
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                
                {/* 加载更多 */}
                {visibleCount < comments.length && (
                  <button
                    onClick={loadMore}
                    disabled={isLoadingMore}
                    className="w-full py-3 text-sm text-cyber-muted-foreground hover:text-cyber-foreground hover:bg-cyber-muted transition-all flex items-center justify-center gap-2 border border-dashed border-cyber-border hover:border-neon-green/50 font-mono"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))' }}
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        加载中...
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        展开更多评论 ({comments.length - visibleCount})
                      </>
                    )}
                  </button>
                )}
                
                {visibleCount >= comments.length && comments.length > 5 && (
                  <div className="text-center py-4">
                    <div 
                      className="inline-flex items-center gap-2 px-4 py-2 bg-cyber-muted text-cyber-muted-foreground"
                      style={{ clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))' }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span className="text-xs font-mono">已显示全部 {comments.length} 条评论</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
            
            {/* 底部输入框 */}
            <div className="border-t border-cyber-border bg-cyber-card p-5 flex-shrink-0">
              {/* 回复提示 */}
              {replyTo && (
                <div className="flex items-center justify-between mb-3 px-1">
                  <div 
                    className="flex items-center gap-2 text-xs px-3 py-1.5 text-neon-green bg-neon-green/10 border border-neon-green/30"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                  >
                    <CornerDownRight className="w-3.5 h-3.5" />
                    回复 <span className="font-semibold">@{replyTo.name}</span>
                  </div>
                  <button 
                    onClick={cancelReply} 
                    className="p-1.5 hover:bg-cyber-muted transition-colors"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                  >
                    <X className="w-4 h-4 text-cyber-muted-foreground" />
                  </button>
                </div>
              )}
              
              {/* 人机验证（配置 Cloudflare Turnstile 后显示） */}
              <HoneypotInput inputRef={guard.hpRef} />
              <TurnstileWidget
                onToken={guard.setTurnstileToken}
                resetKey={guard.turnstileResetKey}
                className="mb-3"
              />

              {/* 输入框区域 */}
              <div className="flex items-end gap-3">
                <div 
                  className="flex-1 bg-cyber-background px-4 py-3 flex items-end gap-3 border border-cyber-border focus-within:border-neon-green focus-within:shadow-[0_0_10px_rgba(var(--accent-primary-rgb),0.251)] transition-all"
                  style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))' }}
                >
                  <textarea
                    ref={commentInputRef}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={replyTo ? `回复 ${replyTo.name}...` : `分享你的想法...`}
                    className="flex-1 bg-transparent text-sm text-cyber-foreground placeholder:text-cyber-muted-foreground focus:outline-none min-h-[20px] max-h-[80px] resize-none font-mono"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        submitComment()
                      }
                    }}
                    rows={1}
                  />
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setShowEmoji(!showEmoji)}
                      className={`p-2 transition-all ${showEmoji ? 'text-neon-green bg-neon-green/10' : 'text-cyber-muted-foreground hover:text-cyber-foreground hover:bg-cyber-muted'}`}
                      style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                    >
                      <Smile className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 text-cyber-muted-foreground hover:text-cyber-foreground hover:bg-cyber-muted transition-all"
                      style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                    >
                      <ImageIcon className="w-5 h-5" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </div>
                </div>
                <button
                  onClick={submitComment}
                  disabled={!comment.trim() && uploadedImages.length === 0}
                  className="px-5 py-3 bg-neon-green text-cyber-background font-semibold text-sm hover:bg-neon-green/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 font-orbitron"
                  style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))' }}
                >
                  <Send className="w-4 h-4" />
                  发送
                </button>
              </div>
              
              {/* 表情选择器 */}
              {showEmoji && (
                <div className="mt-3 p-3 bg-cyber-muted border border-cyber-border animate-in fade-in slide-in-from-bottom-2 duration-200"
                  style={{ clipPath: 'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))' }}
                >
                  <div className="flex flex-wrap gap-2">
                    {EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => addEmoji(emoji)}
                        className="w-9 h-9 flex items-center justify-center text-lg hover:bg-cyber-border transition-colors"
                        style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* 已上传图片预览 */}
              {uploadedImages.length > 0 && (
                <div className="flex gap-2 mt-3">
                  {uploadedImages.map((img, idx) => (
                    <div key={idx} className="relative">
                      <img 
                        src={img} 
                        alt="" 
                        className="w-16 h-16 object-cover border border-cyber-border"
                        style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                      />
                      <button
                        onClick={() => removeImage(idx)}
                        className="absolute -top-2 -right-2 w-5 h-5 bg-neon-red text-cyber-background flex items-center justify-center text-xs"
                        style={{ clipPath: 'polygon(0 0, calc(100% - 1px) 0, 100% 1px, 100% 100%, 1px 100%, 0 calc(100% - 1px))' }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 举报弹窗 */}
      <ReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        type="share"
        targetId={share.id}
        targetTitle={share.content.slice(0, 50) + (share.content.length > 50 ? '...' : '')}
      />

      {/* 图片预览弹窗 - 使用 Portal 避免被遮挡 */}
      {previewImage && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 flex items-center justify-center p-4 bg-black/90 animate-in fade-in duration-200"
          style={{ zIndex: 99999 }}
          onClick={() => setPreviewImage(null)}
        >
          <button 
            className="absolute top-4 right-4 p-2 text-cyber-foreground/80 hover:text-cyber-foreground bg-cyber-muted/50 hover:bg-cyber-muted transition-colors"
            style={{ clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))' }}
            onClick={() => setPreviewImage(null)}
          >
            <X className="w-6 h-6" />
          </button>
          <img 
            src={previewImage} 
            alt="Preview" 
            className="max-w-full max-h-[90vh] object-contain animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          />
        </div>,
        document.body
      )}
    </div>
  )
}

// 根据字符串生成一致的颜色
function stringToColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const colors = [
    'rgb(var(--accent-primary-rgb))', 'rgb(var(--accent-cyan-rgb))', 'rgb(var(--accent-magenta-rgb))', 'rgb(var(--accent-red-rgb))', 'rgb(var(--accent-yellow-rgb))',
    '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#84cc16'
  ]
  return colors[Math.abs(hash) % colors.length]
}

// 调整颜色亮度
function adjustColor(color: string, amount: number): string {
  const hex = color.replace('#', '')
  const r = Math.max(0, Math.min(255, parseInt(hex.substring(0, 2), 16) + amount))
  const g = Math.max(0, Math.min(255, parseInt(hex.substring(2, 4), 16) + amount))
  const b = Math.max(0, Math.min(255, parseInt(hex.substring(4, 6), 16) + amount))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

// 仅放行 http/https 外链，缺失协议时补 https://
function toExternalUrl(value?: string | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^\/\//.test(trimmed)) return `https:${trimmed}`
  return `https://${trimmed.replace(/^\/+/, '')}`
}
