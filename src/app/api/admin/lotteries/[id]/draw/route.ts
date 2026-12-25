import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdmin } from '@/lib/auth'
import { drawLottery } from '@/lib/lottery'

// POST /api/admin/lotteries/[id]/draw  手动开奖 / 重抽
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const params = await props.params
    const shareId = parseInt(params.id)
    if (!Number.isFinite(shareId)) {
      return NextResponse.json({ error: '无效的抽奖 ID' }, { status: 400 })
    }

    const share = await prisma.share.findUnique({
      where: { id: shareId },
      select: { id: true, type: true, status: true, lotteryDrawnAt: true },
    })
    if (!share || share.type !== 'lottery') {
      return NextResponse.json({ error: '抽奖不存在' }, { status: 404 })
    }
    if (share.status !== 'approved') {
      return NextResponse.json({ error: '请先恢复/通过该抽奖后再开奖' }, { status: 400 })
    }

    const redraw = Boolean(share.lotteryDrawnAt)
    const result = await drawLottery(shareId, { force: true })
    if (!result) {
      return NextResponse.json({ error: '开奖失败，请稍后重试' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      redraw,
      drawnAt: result.drawnAt,
      entryCount: result.entryCount,
      winners: result.winners,
    })
  } catch (error: any) {
    console.error('开奖失败:', error)
    return NextResponse.json({ error: '开奖失败: ' + error.message }, { status: 500 })
  }
}
