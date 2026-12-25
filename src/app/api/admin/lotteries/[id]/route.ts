import { NextRequest, NextResponse } from 'next/server'
import sanitizeHtml from 'sanitize-html'
import { prisma } from '@/lib/prisma'
import { verifyAdmin } from '@/lib/auth'

const ALLOWED_STATUS = ['pending', 'approved', 'rejected', 'suspended']

// PATCH /api/admin/lotteries/[id]  编辑抽奖
export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const params = await props.params
    const shareId = parseInt(params.id)
    if (!Number.isFinite(shareId)) {
      return NextResponse.json({ error: '无效的抽奖 ID' }, { status: 400 })
    }

    const existing = await prisma.share.findUnique({
      where: { id: shareId },
      select: { id: true, type: true, lotteryDrawnAt: true },
    })
    if (!existing || existing.type !== 'lottery') {
      return NextResponse.json({ error: '抽奖不存在' }, { status: 404 })
    }

    const body = await request.json()
    const data: Record<string, any> = {}

    if (body.prize !== undefined) {
      const prize = String(body.prize || '').trim()
      if (!prize) return NextResponse.json({ error: '请填写奖品名称' }, { status: 400 })
      if (prize.length > 100) return NextResponse.json({ error: '奖品名称不能超过 100 字' }, { status: 400 })
      data.lotteryPrize = prize
    }
    if (body.content !== undefined) {
      const content = sanitizeHtml(String(body.content || '').trim(), { allowedTags: [], allowedAttributes: {} })
      if (!content) return NextResponse.json({ error: '活动说明不能为空' }, { status: 400 })
      data.content = content
    }
    if (body.endsAt !== undefined) {
      const endsAt = new Date(body.endsAt)
      if (Number.isNaN(endsAt.getTime())) {
        return NextResponse.json({ error: '请选择有效的开奖时间' }, { status: 400 })
      }
      // 已开奖的不允许再把时间改到过去以外的操作；未开奖要求晚于当前时间
      if (!existing.lotteryDrawnAt && endsAt.getTime() <= Date.now()) {
        return NextResponse.json({ error: '开奖时间必须晚于当前时间' }, { status: 400 })
      }
      data.lotteryEndsAt = endsAt
    }
    if (body.winnerCount !== undefined) {
      const winnerCount = parseInt(String(body.winnerCount), 10)
      if (!Number.isFinite(winnerCount) || winnerCount < 1 || winnerCount > 100) {
        return NextResponse.json({ error: '中奖人数需在 1-100 之间' }, { status: 400 })
      }
      data.lotteryWinnerCount = winnerCount
    }
    if (body.status !== undefined) {
      if (!ALLOWED_STATUS.includes(body.status)) {
        return NextResponse.json({ error: '无效的状态' }, { status: 400 })
      }
      data.status = body.status
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: '没有需要更新的字段' }, { status: 400 })
    }

    const updated = await prisma.share.update({
      where: { id: shareId },
      data,
      select: {
        id: true,
        content: true,
        status: true,
        lotteryPrize: true,
        lotteryEndsAt: true,
        lotteryWinnerCount: true,
        lotteryDrawnAt: true,
      },
    })
    return NextResponse.json({ lottery: updated })
  } catch (error: any) {
    console.error('编辑抽奖失败:', error)
    return NextResponse.json({ error: '编辑失败: ' + error.message }, { status: 500 })
  }
}

// DELETE /api/admin/lotteries/[id]  删除抽奖（连带参与记录/评论）
export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const params = await props.params
    const shareId = parseInt(params.id)
    if (!Number.isFinite(shareId)) {
      return NextResponse.json({ error: '无效的抽奖 ID' }, { status: 400 })
    }

    const existing = await prisma.share.findUnique({
      where: { id: shareId },
      select: { id: true, type: true },
    })
    if (!existing || existing.type !== 'lottery') {
      return NextResponse.json({ error: '抽奖不存在' }, { status: 404 })
    }

    await prisma.$transaction([
      prisma.lotteryEntry.deleteMany({ where: { shareId } }),
      prisma.shareComment.deleteMany({ where: { shareId } }),
      prisma.share.delete({ where: { id: shareId } }),
    ])

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('删除抽奖失败:', error)
    return NextResponse.json({ error: '删除失败: ' + error.message }, { status: 500 })
  }
}
