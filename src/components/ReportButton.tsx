'use client'

import { useState } from 'react'
import { Flag } from 'lucide-react'
import ReportModal from './ReportModal'

interface ReportButtonProps {
  type: 'tool' | 'share' | 'comment' | 'share_comment'
  targetId: number
  targetTitle?: string
  className?: string
}

export default function ReportButton({ type, targetId, targetTitle, className = '' }: ReportButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className={`flex items-center justify-center gap-2 rounded-xl border border-cyber-border/60 bg-cyber-card/40 py-3 font-mono text-sm text-cyber-muted-foreground backdrop-blur-sm transition-colors hover:border-neon-red/50 hover:text-neon-red ${className}`}
      >
        <Flag className="w-4 h-4" />
        报告问题
      </button>

      <ReportModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        type={type}
        targetId={targetId}
        targetTitle={targetTitle}
      />
    </>
  )
}
