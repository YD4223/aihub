'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, Image as ImageIcon, Send, Loader2, GripVertical, Bold, Italic, Code, Link, Heading1, ImagePlus } from 'lucide-react'
import TurnstileWidget, { HoneypotInput } from '@/components/TurnstileWidget'
import { useFormGuard } from '@/lib/useFormGuard'

interface Props {
  isOpen: boolean
  onClose: () => void
  mode?: 'tool' | 'life' | 'tech' | 'qa' | 'lottery'
  onSuccess?: () => void
}

export default function CreateShareModalNew({ isOpen, onClose, mode = 'life', onSuccess }: Props) {
  const guard = useFormGuard()
  const MAX_CONTENT = mode === 'tech' ? 1500 : (mode === 'qa' ? 200 : mode === 'lottery' ? 600 : 100)
  const MAX_IMAGES = mode === 'qa' ? 0 : mode === 'lottery' ? 3 : 9
  const isTechMode = mode === 'tech'
  const isQaMode = mode === 'qa'
  const isLotteryMode = mode === 'lottery'

  const [user, setUser] = useState<{ id: number; username: string; avatarUrl?: string } | null>(null)
  const [content, setContent] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [mounted, setMounted] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [reviewNotice, setReviewNotice] = useState(false)
  // 抽奖字段
  const [prize, setPrize] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [winnerCount, setWinnerCount] = useState('1')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)

  // Markdown 工具栏操作
  const insertMd = (before: string, after: string = '') => {
    const ta = textareaRef.current
    if (!ta) return
    const start = ta.selectionStart
    const end = ta.selectionEnd
    const selected = content.substring(start, end) || '文字'
    const newText = content.substring(0, start) + before + selected + after + content.substring(end)
    setContent(newText)
    setTimeout(() => {
      ta.focus()
      const pos = start + before.length + selected.length + after.length
      ta.setSelectionRange(pos, pos)
    }, 0)
  }

  const insertLink = () => {
    const url = prompt('输入链接地址（URL）:', 'https://')
    if (!url) return
    const ta = textareaRef.current
    if (!ta) return
    const start = ta.selectionStart
    const end = ta.selectionEnd
    const selected = content.substring(start, end) || '链接文字'
    const markdown = `[${selected}](${url})`
    const newText = content.substring(0, start) + markdown + content.substring(end)
    setContent(newText)
    setTimeout(() => {
      ta.focus()
      ta.setSelectionRange(start + markdown.length, start + markdown.length)
    }, 0)
  }

  const insertImageMd = () => {
    // 触发图片上传，等上传完成后自动插入 ![](url)
    fileInputRef.current?.click()
  }

  const handleImageUploadMd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (images.length + files.length > MAX_IMAGES) {
      setError(`最多上传 ${MAX_IMAGES} 张图片`)
      return
    }
    files.forEach(file => {
      if (file.size > 10 * 1024 * 1024) {
        setError('单张图片不超过 10MB')
        return
      }
      const reader = new FileReader()
      reader.onload = (ev) => {
        const base64 = ev.target?.result as string
        setImages(prev => [...prev, base64])
        // 同时在文本中插入 Markdown 图片引用
        const ta = textareaRef.current
        if (ta) {
          const start = ta.selectionStart
          const md = `![${file.name}](${base64.substring(0, 50)}...)`
          setContent(prev => prev.substring(0, start) + '\n' + md + '\n' + prev.substring(ta.selectionEnd))
          setTimeout(() => ta.focus(), 0)
        }
      }
      reader.readAsDataURL(file)
    })
    e.target.value = ''
  }

  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem('user')
    if (saved) setUser(JSON.parse(saved))
  }, [])

  useEffect(() => {
    if (isOpen) {
      setContent('')
      setImages([])
      setError('')
      setSelectedTags([])
      setTagInput('')
      setReviewNotice(false)
      setPrize('')
      setEndsAt(isLotteryMode ? defaultLotteryEnd() : '')
      setWinnerCount('1')
      guard.markFormStart()
      guard.resetGuard()
    }
  }, [isOpen])

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    if (images.length + files.length > MAX_IMAGES) {
      setError(`最多上传 ${MAX_IMAGES} 张图片`)
      return
    }
    files.forEach(file => {
      if (file.size > 10 * 1024 * 1024) {
        setError('单张图片不超过 10MB')
        return
      }
      const reader = new FileReader()
      reader.onload = (ev) => {
        setImages(prev => [...prev, ev.target?.result as string])
      }
      reader.readAsDataURL(file)
    })
    e.target.value = ''
  }

  function removeImage(idx: number) {
    setImages(prev => prev.filter((_, i) => i !== idx))
  }

  const MAX_TAGS = 5

  function addTag() {
    const trimmed = tagInput.trim().replace(/^#+/, '')
    if (!trimmed) return
    if (selectedTags.length >= MAX_TAGS) {
      setError(`最多添加 ${MAX_TAGS} 个标签`)
      return
    }
    if (selectedTags.includes(trimmed)) return
    if (trimmed.length > 20) {
      setError('每个标签不超过 20 个字')
      return
    }
    setSelectedTags(prev => [...prev, trimmed])
    setTagInput('')
    setError('')
  }

  function removeTag(idx: number) {
    setSelectedTags(prev => prev.filter((_, i) => i !== idx))
  }

  // 拖拽排序相关状态
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  function handleDragStart(idx: number) {
    setDraggedIndex(idx)
  }

  function handleDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault()
    if (draggedIndex === null || draggedIndex === idx) return
    setDragOverIndex(idx)
  }

  function handleDrop(e: React.DragEvent, dropIdx: number) {
    e.preventDefault()
    if (draggedIndex === null || draggedIndex === dropIdx) {
      setDraggedIndex(null)
      setDragOverIndex(null)
      return
    }
    
    // 重新排序图片
    setImages(prev => {
      const newImages = [...prev]
      const draggedImage = newImages[draggedIndex]
      newImages.splice(draggedIndex, 1)
      newImages.splice(dropIdx, 0, draggedImage)
      return newImages
    })
    
    setDraggedIndex(null)
    setDragOverIndex(null)
  }

  function handleDragEnd() {
    setDraggedIndex(null)
    setDragOverIndex(null)
  }

  async function handleSubmit() {
    if (!user) {
      setError('请先登录')
      return
    }
    if (isLotteryMode) {
      if (!prize.trim()) {
        setError('请填写奖品名称')
        return
      }
      if (prize.trim().length > 100) {
        setError('奖品名称不能超过 100 字')
        return
      }
      const endsDate = new Date(endsAt)
      if (!endsAt || Number.isNaN(endsDate.getTime())) {
        setError('请选择开奖时间')
        return
      }
      if (endsDate.getTime() <= Date.now()) {
        setError('开奖时间必须晚于当前时间')
        return
      }
      const wc = parseInt(winnerCount, 10)
      if (!Number.isFinite(wc) || wc < 1 || wc > 100) {
        setError('中奖人数需在 1-100 之间')
        return
      }
    }
    if (!content.trim() && images.length === 0 && !isLotteryMode) {
      setError(isQaMode ? '请填写你的问题' : '请填写内容或上传图片')
      return
    }
    if (content.length > MAX_CONTENT) {
      setError(`文字不能超过 ${MAX_CONTENT} 字，当前 ${content.length} 字`)
      return
    }

    setIsSubmitting(true)
    setError('')
    try {
      const res = await fetch('/api/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: mode === 'tech' ? 'tech_share' : mode === 'qa' ? 'qa_help' : mode === 'lottery' ? 'lottery' : mode,
          content: content.trim(),
          images: isQaMode ? null : (images.length > 0 ? images : null),
          userId: user.id,
          tags: selectedTags.length > 0 ? selectedTags.join(',') : null,
          ...(isLotteryMode
            ? {
                lotteryPrize: prize.trim(),
                lotteryEndsAt: new Date(endsAt).toISOString(),
                lotteryWinnerCount: parseInt(winnerCount, 10),
              }
            : {}),
          ...guard.guardFields()
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '发布失败')

      // 管理员直接成功，非管理员显示审核提示
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}')
      if (savedUser.role === 'ADMIN') {
        onSuccess?.()
        onClose()
      } else {
        setReviewNotice(true)
        setTimeout(() => {
          setReviewNotice(false)
          onClose()
        }, 3000)
      }
    } catch (err: any) {
      setError(err.message || '发布失败')
    } finally {
      setIsSubmitting(false)
      guard.resetGuard()
    }
  }

  if (!isOpen || !mounted) return null

  // 获取用户头像颜色
  const userColor = stringToColor(user?.username || '用户')

  return createPortal(
    <div 
      className="fixed inset-0 z-[99999] flex items-start justify-center pt-[10vh] bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div 
        className="rounded-2xl border border-cyber-border bg-cyber-card/88 backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.45)] w-[90%] max-w-[500px] min-h-[400px] max-h-[80vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200"
        style={{
          clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px))'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-cyber-border flex-shrink-0 bg-cyber-background">
          <h2 className="text-lg font-bold text-cyber-foreground font-orbitron uppercase tracking-wider">
            <span className="text-neon-green">{'>'}</span> {isTechMode ? '发布技术分享' : isQaMode ? '提问' : isLotteryMode ? '发布抽奖' : '发布动态'}
          </h2>
          <button 
            onClick={onClose}
            className="p-2 text-cyber-muted-foreground hover:text-neon-green hover:bg-cyber-muted transition-all"
            style={{ clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {/* 用户信息 */}
          <div className="flex items-center gap-3 mb-4">
            <div 
              className="w-10 h-10 flex items-center justify-center text-cyber-background font-bold text-sm flex-shrink-0 font-orbitron"
              style={{ 
                background: `linear-gradient(135deg, ${userColor} 0%, ${adjustColor(userColor, -30)} 100%)`,
                clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))'
              }}
            >
              {user?.username?.charAt(0).toUpperCase() || '?'}
            </div>
            <div className="flex-1">
              {user ? (
                <div className="flex items-center gap-2">
                  <span className="font-bold text-cyber-foreground font-orbitron">{user.username}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium border border-neon-green text-neon-green"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                    </svg>
                    {isTechMode ? '技术分享' : isQaMode ? '提问' : isLotteryMode ? '抽奖活动' : '发布动态'}
                  </span>
                </div>
              ) : (
                <span className="text-neon-red text-sm font-mono">[错误] 请先登录</span>
              )}
            </div>
          </div>
          
          {/* 文本输入 */}
          {isTechMode && (
            <div className="flex flex-wrap gap-1 mb-2 px-1 py-2 border border-cyber-border bg-cyber-input"
              style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))' }}
            >
              <button onClick={() => insertMd('**', '**')} className="p-1.5 text-cyber-muted-foreground hover:text-neon-green hover:bg-cyber-muted transition-all rounded" title="加粗 Ctrl+B">
                <Bold className="w-4 h-4" />
              </button>
              <button onClick={() => insertMd('*', '*')} className="p-1.5 text-cyber-muted-foreground hover:text-neon-green hover:bg-cyber-muted transition-all rounded" title="斜体 Ctrl+I">
                <Italic className="w-4 h-4" />
              </button>
              <div className="w-px h-5 bg-cyber-border mx-1 self-center" />
              <button onClick={() => insertMd('`', '`')} className="p-1.5 text-cyber-muted-foreground hover:text-neon-cyan hover:bg-cyber-muted transition-all rounded" title="行内代码">
                <Code className="w-4 h-4" />
              </button>
              <button onClick={() => insertMd('```\n', '\n```')} className="p-1.5 text-cyber-muted-foreground hover:text-neon-cyan hover:bg-cyber-muted transition-all rounded text-[10px] font-mono font-bold" title="代码块">
                &lt;/&gt;
              </button>
              <div className="w-px h-5 bg-cyber-border mx-1 self-center" />
              <button onClick={() => insertMd('## ', '')} className="p-1.5 text-cyber-muted-foreground hover:text-neon-yellow hover:bg-cyber-muted transition-all rounded text-xs font-bold" title="标题 H2">
                <Heading1 className="w-4 h-4" />
              </button>
              <button onClick={() => insertMd('[', '](url)')} className="p-1.5 text-cyber-muted-foreground hover:text-neon-green hover:bg-cyber-muted transition-all rounded" title="插入链接">
                <Link className="w-4 h-4" />
              </button>
              <button onClick={insertImageMd} className="p-1.5 text-cyber-muted-foreground hover:text-neon-green hover:bg-cyber-muted transition-all rounded" title="插入图片">
                <ImagePlus className="w-4 h-4" />
              </button>
            </div>
          )}
          {/* 抽奖字段：奖品 / 开奖时间 / 中奖人数 */}
          {isLotteryMode && (
            <div className="mb-3 space-y-2.5">
              <div>
                <label className="mb-1 block font-mono text-[11px] text-neon-yellow">🎁 奖品名称 *</label>
                <input
                  type="text"
                  value={prize}
                  onChange={(e) => setPrize(e.target.value)}
                  maxLength={100}
                  placeholder="例如：ChatGPT Plus 月卡 / 10 元红包 / 站内 500 积分"
                  className="w-full bg-cyber-background border border-cyber-border px-3 py-2.5 text-sm text-cyber-foreground font-mono placeholder:text-cyber-muted-foreground focus:outline-none focus:border-neon-yellow transition-all"
                  style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))' }}
                />
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_140px]">
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-neon-yellow">⏰ 开奖时间 *</label>
                  <input
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full bg-cyber-background border border-cyber-border px-3 py-2.5 text-sm text-cyber-foreground font-mono focus:outline-none focus:border-neon-yellow transition-all"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))', colorScheme: 'dark' }}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-neon-yellow">🏆 中奖人数 *</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={winnerCount}
                    onChange={(e) => setWinnerCount(e.target.value)}
                    className="w-full bg-cyber-background border border-cyber-border px-3 py-2.5 text-sm text-cyber-foreground font-mono focus:outline-none focus:border-neon-yellow transition-all"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))' }}
                  />
                </div>
              </div>
            </div>
          )}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={content}
              onChange={e => {
                if (e.target.value.length <= MAX_CONTENT) {
                  setContent(e.target.value)
                }
              }}
              placeholder={isTechMode ? '分享你的技术经验、教程、踩坑记录...\n支持 Markdown 格式' : isQaMode ? '描述你的问题，尽量详细一些...' : isLotteryMode ? '填写活动说明 / 抽奖规则（选填）...' : '分享你的生活...'}
              className={`w-full ${isTechMode ? 'h-[300px]' : 'h-[120px]'} bg-cyber-background border text-cyber-foreground text-sm resize-none focus:outline-none transition-all p-4 font-mono ${
                content.length >= MAX_CONTENT
                  ? 'border-neon-red focus:border-neon-red focus:shadow-[0_0_10px_rgba(var(--accent-red-rgb),0.251)]'
                  : content.length >= MAX_CONTENT * 0.8
                  ? 'border-neon-yellow focus:border-neon-yellow focus:shadow-[0_0_10px_rgba(var(--accent-yellow-rgb),0.251)]'
                  : 'border-cyber-border focus:border-neon-green focus:shadow-[0_0_10px_rgba(var(--accent-primary-rgb),0.251)]'
              }`}
              style={{
                clipPath: 'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))'
              }}
            />
            {/* 字数计数 */}
            <div className={`absolute bottom-2 right-3 text-xs font-mono ${
              content.length >= MAX_CONTENT
                ? 'text-neon-red'
                : content.length >= MAX_CONTENT * 0.8
                ? 'text-neon-yellow'
                : 'text-cyber-muted-foreground'
            }`}>
              {content.length}/{MAX_CONTENT}
            </div>
          </div>

          {/* 话题标签输入 */}
          <div className="mt-3">
            <div className="flex items-center gap-2 flex-wrap border border-cyber-border bg-cyber-background px-3 py-2"
              style={{ clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))' }}
            >
              <span className="text-neon-cyan text-xs font-mono">#</span>
              <input
                type="text"
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault()
                    addTag()
                  }
                }}
                onBlur={addTag}
                placeholder="添加话题标签（输入后自动添加）"
                className="flex-1 bg-transparent border-none outline-none text-cyber-foreground text-xs font-mono placeholder:text-cyber-muted-foreground"
              />
            </div>
            {selectedTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {selectedTags.map((tag, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono bg-neon-cyan/10 border border-neon-cyan/30 text-neon-cyan"
                    style={{ clipPath: 'polygon(0 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 3px 100%, 0 calc(100% - 3px))' }}
                  >
                    # {tag}
                    <button onClick={() => removeTag(i)} className="text-cyber-muted-foreground hover:text-neon-red transition-colors ml-0.5">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 规则提示 */}
          <div className="flex items-center gap-4 mt-2 px-1">
            <span className="text-[10px] font-mono text-cyber-muted-foreground">
              {'>'} 文字上限 <span className="text-neon-cyan">{MAX_CONTENT}</span> 字
            </span>
            {!isQaMode && (
              <span className="text-[10px] font-mono text-cyber-muted-foreground">
                {'>'} 图片上限 <span className="text-neon-cyan">{MAX_IMAGES}</span> 张
              </span>
            )}
            {images.length > 1 && (
              <span className="text-[10px] font-mono text-neon-green">
                {'>'} 拖拽图片可调整顺序
              </span>
            )}
          </div>

          {/* 图片预览 - 支持拖拽排序（非技术分享/问答模式） */}
          {!isTechMode && !isQaMode && (
          <div className="flex flex-wrap gap-2 mt-4">
            {images.map((img, idx) => (
              <div 
                key={idx} 
                className={`relative w-20 h-20 group cursor-move transition-all duration-200 ${
                  draggedIndex === idx ? 'opacity-50 scale-95' : ''
                } ${
                  dragOverIndex === idx && draggedIndex !== idx ? 'scale-105 ring-2 ring-neon-green' : ''
                }`}
                draggable
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                title="拖拽可调整顺序"
              >
                {/* 序号标识 */}
                <div className="absolute -top-1.5 -left-1.5 w-5 h-5 bg-neon-green text-cyber-background text-[10px] font-bold flex items-center justify-center z-10"
                  style={{
                    clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))'
                  }}
                >
                  {idx + 1}
                </div>
                {/* 拖拽手柄 */}
                <div className="absolute top-0 right-0 p-1 bg-cyber-background/80 text-cyber-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <GripVertical className="w-3 h-3" />
                </div>
                <img 
                  src={img} 
                  alt="" 
                  className="w-full h-full object-cover border border-cyber-border"
                  style={{
                    clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))'
                  }}
                />
                <button 
                  onClick={() => removeImage(idx)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-neon-red text-cyber-background text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all font-bold z-10"
                  style={{
                    clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))'
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            {images.length < MAX_IMAGES && (
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-20 h-20 border-2 border-dashed border-cyber-border bg-cyber-background text-cyber-muted-foreground flex items-center justify-center hover:border-neon-green hover:text-neon-green hover:bg-cyber-muted transition-all"
                style={{
                  clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))'
                }}
              >
                <ImageIcon className="w-6 h-6" />
              </button>
            )}
          </div>
          )}

          <HoneypotInput inputRef={guard.hpRef} />
          <TurnstileWidget
            onToken={guard.setTurnstileToken}
            resetKey={guard.turnstileResetKey}
            className="mt-4 flex justify-center"
          />

          {/* 错误提示 */}
          {error && (
            <div className="mt-4 p-3 bg-neon-red/10 border border-neon-red text-neon-red text-sm font-mono"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))'
              }}
            >
              [错误] {error}
            </div>
          )}
          
          {/* 审核提示 */}
          {reviewNotice && (
            <div className="mt-4 p-3 bg-neon-yellow/10 border border-neon-yellow text-neon-yellow text-sm font-mono animate-in fade-in slide-in-from-bottom-2 duration-300"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 6px 100%, 0 calc(100% - 6px))'
              }}
            >
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 flex-shrink-0 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                <span>帖子已提交，等待管理员审核通过后即可显示</span>
              </div>
              <div className="mt-2 h-1 bg-neon-yellow/20 rounded-full overflow-hidden">
                <div className="h-full bg-neon-yellow rounded-full animate-pulse" style={{ width: '60%' }} />
              </div>
            </div>
          )}

          {/* 发布按钮 */}
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || reviewNotice}
            className={`w-full mt-5 py-3 font-bold text-sm flex items-center justify-center gap-2 transition-all uppercase tracking-wider font-orbitron ${
              isSubmitting 
                ? 'bg-cyber-muted text-cyber-muted-foreground cursor-not-allowed' 
                : 'bg-neon-green text-cyber-background hover:bg-neon-green/90 hover:shadow-[0_0_20px_rgba(var(--accent-primary-rgb),0.376)]'
            }`}
            style={{
              clipPath: 'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))'
            }}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                发布中...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                发布
              </>
            )}
          </button>

          {!isQaMode && (
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={isTechMode ? handleImageUploadMd : handleImageUpload}
          />
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

// 默认开奖时间：明天 20:00（本地时间，datetime-local 需要的格式）
function defaultLotteryEnd(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(20, 0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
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
