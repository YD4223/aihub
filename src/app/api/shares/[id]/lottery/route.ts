import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/auth'
import { drawLottery, getLotteryState } from '@/lib/lottery'

// GET /api/shares/[id]/lottery  查询抽奖状态（到点自动结算）
export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const shareId = parseInt(params.id)
    if (!Number.isFinite(shareId)) {
      return NextResponse.json({ error: '无效的抽奖 ID' }, { status: 400 })
    }

    // 当前登录用户（可选，用于返回是否已参与）
    let userId: number | null = null
    const token = request.cookies.get('auth_token')?.value
    if (token) {
      const rows = await prisma.$queryRawUnsafe<Array<{ id: number }>>(
        `SELECT id FROM users WHERE "sessionToken" = $1 LIMIT 1`,
        token
      )
      if (rows.length > 0) userId = rows[0].id
    }

    const share = await prisma.share.findUnique({
      where: { id: shareId },
      select: {
        type: true,
        status: true,
        lotteryEndsAt: true,
        lotteryDrawnAt: true,
      },
    })
    if (!share || share.type !== 'lottery' || share.status !== 'approved') {
      return NextResponse.json({ error: '抽奖不存在' }, { status: 404 })
    }

    // 到点自动开奖
    if (!share.lotteryDrawnAt && share.lotteryEndsAt && share.lotteryEndsAt.getTime() <= Date.now()) {
      await drawLottery(shareId).catch((e) => console.error('[lottery] 自动开奖失败', e))
    }

    const state = await getLotteryState(shareId)
    if (!state) return NextResponse.json({ error: '抽奖不存在' }, { status: 404 })

    let joined = false
    if (userId) {
      const entry = await prisma.lotteryEntry.findUnique({
        where: { shareId_userId: { shareId, userId } },
        select: { id: true },
      })
      joined = Boolean(entry)
    }

    return NextResponse.json({
      joined,
      entryCount: state.entryCount,
      drawn: Boolean(state.lotteryDrawnAt),
      drawnAt: state.lotteryDrawnAt,
      endsAt: state.lotteryEndsAt,
      prize: state.lotteryPrize,
      winnerCount: state.lotteryWinnerCount,
      winners: state.winners,
    })
  } catch (error: any) {
    console.error('获取抽奖状态失败:', error)
    return NextResponse.json({ error: '获取失败' }, { status: 500 })
  }
}

// POST /api/shares/[id]/lottery  参与抽奖（需登录，同一账号只能参与一次）
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const shareId = parseInt(params.id)
    if (!Number.isFinite(shareId)) {
      return NextResponse.json({ error: '无效的抽奖 ID' }, { status: 400 })
    }

    const auth = await requireUser(request)
    if (auth instanceof NextResponse) return auth
    const userId = auth.userId

    const share = await prisma.share.findUnique({
      where: { id: shareId },
      select: { type: true, status: true, lotteryEndsAt: true, lotteryDrawnAt: true },
    })
    if (!share || share.type !== 'lottery' || share.status !== 'approved') {
      return NextResponse.json({ error: '抽奖不存在或已下架' }, { status: 404 })
    }

    // 已到点：先自动开奖，再拒绝参与
    if (!share.lotteryDrawnAt && share.lotteryEndsAt && share.lotteryEndsAt.getTime() <= Date.now()) {
      await drawLottery(shareId).catch((e) => console.error('[lottery] 自动开奖失败', e))
    }
    if (share.lotteryDrawnAt || !share.lotteryEndsAt || share.lotteryEndsAt.getTime() <= Date.now()) {
      return NextResponse.json({ error: '抽奖已结束，无法继续参与' }, { status: 400 })
    }

    let alreadyJoined = false
    try {
      await prisma.lotteryEntry.create({ data: { shareId, userId } })
    } catch (e: any) {
      if (e?.code === 'P2002') {
        alreadyJoined = true
      } else {
        throw e
      }
    }

    const entryCount = await prisma.lotteryEntry.count({ where: { shareId } })

    return NextResponse.json({
      success: true,
      joined: true,
      alreadyJoined,
      entryCount,
    })
  } catch (error: any) {
    console.error('参与抽奖失败:', error)
    return NextResponse.json({ error: '参与失败，请稍后重试' }, { status: 500 })
  }
}
