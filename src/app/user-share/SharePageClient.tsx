'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Plus, Wrench, Sparkles, Code, Gift } from 'lucide-react'

// 发布弹窗仅在点击时才会用到：按需加载，避免进首屏包（表单 + 图标约 700 行）
const CreateShareModal = dynamic(() => import('@/components/CreateShareModalNew'), { ssr: false })

interface SharePageClientProps {
  mode: 'tool' | 'life' | 'tech' | 'lottery'
}

export default function SharePageClient({ mode }: SharePageClientProps) {
  const [showModal, setShowModal] = useState(false)
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  function handleToolSubmit() {
    if (!isClient) return
    
    const saved = localStorage.getItem('user')
    if (!saved) {
      window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname + window.location.search)
      return
    }
    
    // 工具圈：跳转到主页的提交工具页面
    window.location.href = '/submit'
  }

  function handleLifeShare() {
    if (!isClient) return

    // 抽奖活动仅站长可发布，普通用户引导参与
    if (mode === 'lottery') {
      const saved = localStorage.getItem('user')
      if (!saved) {
        window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname + window.location.search)
        return
      }
      try {
        const u = JSON.parse(saved)
        if (u?.role !== 'ADMIN') {
          alert('抽奖活动由站长发布，普通用户直接参与抽奖即可～')
          return
        }
      } catch {
        return
      }
    }

    // 生活圈/技术分享/抽奖：打开发布弹窗（弹窗内部会处理登录状态）
    setShowModal(true)
  }

  const isToolMode = mode === 'tool'
  const isLifeMode = mode === 'life'
  const isTechMode = mode === 'tech'
  const isLotteryMode = mode === 'lottery'
  const showPublishModal = isLifeMode || isTechMode || isLotteryMode

  function getButtonText() {
    if (isToolMode) return <><Wrench className="w-4 h-4" />提交工具</>
    if (isTechMode) return <><Code className="w-4 h-4" />技术分享</>
    if (isLotteryMode) return <><Gift className="w-4 h-4" />发抽奖</>
    return <><Sparkles className="w-4 h-4" />发布动态</>
  }

  function getButtonStyle() {
    if (isToolMode) return 'bg-neon-green text-cyber-background hover:brightness-110'
    if (isTechMode) return 'bg-neon-magenta text-cyber-background hover:brightness-110'
    if (isLotteryMode) return 'lottery-publish-btn'
    return 'bg-neon-cyan text-cyber-background hover:brightness-110'
  }

  return (
    <>
      <button
        onClick={isToolMode ? handleToolSubmit : handleLifeShare}
        className={`flex flex-shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-bold transition-all shadow-[0_0_18px_rgba(0,0,0,0.25)] ${getButtonStyle()}`}
      >
        <Plus className="w-4 h-4" />
        {getButtonText()}
      </button>

      {/* 生活圈/技术分享/抽奖使用弹窗发布 */}
      {showModal && showPublishModal && (
        <CreateShareModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            window.location.href = `/user-share?tab=${mode}`
          }}
          mode={mode}
        />
      )}
    </>
  )
}
