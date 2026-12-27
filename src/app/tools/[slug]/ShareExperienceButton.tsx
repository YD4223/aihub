'use client'

import { useState, useEffect } from 'react'
import { MessageSquare } from 'lucide-react'
import CreateShareModal from '@/components/CreateShareModal'
import { useRouter } from 'next/navigation'

interface ShareExperienceButtonProps {
  tool: {
    id: number
    name: string
    slug: string
    shortDesc: string
    logoUrl?: string | null
    categoryName?: string
  }
}

export default function ShareExperienceButton({ tool }: ShareExperienceButtonProps) {
  const [user, setUser] = useState<{ id: number; username: string } | null>(null)
  const [showModal, setShowModal] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const saved = localStorage.getItem('user')
    if (saved) setUser(JSON.parse(saved))
  }, [])

  function handleClick() {
    if (!user) {
      router.push('/login')
      return
    }
    setShowModal(true)
  }

  return (
    <>
      <button
        onClick={handleClick}
        className="flex items-center gap-2 rounded-xl border border-neon-magenta/50 bg-neon-magenta/10 px-5 py-3 font-mono text-sm font-semibold text-neon-magenta shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-neon-magenta hover:text-cyber-background"
      >
        <MessageSquare className="w-5 h-5" />
        分享体验
      </button>

      <CreateShareModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        defaultTool={{
          id: tool.id,
          name: tool.name,
          slug: tool.slug,
          shortDesc: tool.shortDesc,
          logoUrl: tool.logoUrl || undefined,
          categoryName: tool.categoryName
        }}
        onSuccess={() => {
          router.refresh()
          // 发布成功自动滚动到评论区，看看别人分享
          setTimeout(() => {
            document.getElementById('share-section')?.scrollIntoView({ behavior: 'smooth' })
          }, 500)
        }}
      />
    </>
  )
}
