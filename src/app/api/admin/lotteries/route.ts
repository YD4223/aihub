import { NextRequest, NextResponse } from 'next/server'
import sanitizeHtml from 'sanitize-html'
import { prisma } from '@/lib/prisma'
import { verifyAdmin } from '@/lib/auth'
import { settleDueLotteries } from '@/lib/lottery'

// GET /api/admin/lotteries  抽奖列表（含参与人数 / 中奖名单）
export async function GET(request: NextRequest) {
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    // 到点未开奖的先自动结算
    await settleDueLotteries()

    const shares = await prisma.share.findMany({
      where: { type: 'lottery' },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        content: true,
        images: true,
        status: true,
        createdAt: true,
        lotteryPrize: true,
        lotteryEndsAt: true,
        lotteryWinnerCount: true,
        lotteryDrawnAt: true,
        user: { select: { id: true, username: true } },
        _count: { select: { lotteryEntries: true } },
        lotteryEntries: {
          where: { isWinner: true },
          select: { userId: true, user: { select: { id: true, username: true, avatarUrl: true } } },
        },
      },
    })

    const now = Date.now()
    const list = shares.map((s) => {
      const ended = s.lotteryEndsAt ? s.lotteryEndsAt.getTime() <= now : false
      return {
        id: s.id,
        content: s.content,
        images: s.images,
        status: s.status,
        createdAt: s.createdAt,
        prize: s.lotteryPrize || '',
        endsAt: s.lotteryEndsAt,
        winnerCount: s.lotteryWinnerCount || 1,
        drawnAt: s.lotteryDrawnAt,
        author: s.user?.username || '',
        entryCount: s._count.lotteryEntries,
        winners: s.lotteryEntries.map((e) => ({
          id: e.user.id,
          username: e.user.username,
          avatarUrl: e.user.avatarUrl,
        })),
        phase: s.status !== 'approved' ? 'offline' : s.lotteryDrawnAt ? 'drawn' : ended ? 'ended' : 'running',
      }
    })

    return NextResponse.json({ lotteries: list })
  } catch (error: any) {
    console.error('获取抽奖列表失败:', error)
    return NextResponse.json({ error: '获取失败: ' + error.message }, { status: 500 })
  }
}

// POST /api/admin/lotteries  新建抽奖
export async function POST(request: NextRequest) {
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const body = await request.json()
    const prize = String(body.prize || '').trim()
    const contentRaw = String(body.content || '').trim()
    const endsAtRaw = body.endsAt
    const winnerCount = parseInt(String(body.winnerCount ?? '1'), 10)

    if (!prize) return NextResponse.json({ error: '请填写奖品名称' }, { status: 400 })
    if (prize.length > 100) return NextResponse.json({ error: '奖品名称不能超过 100 字' }, { status: 400 })

    const endsAt = new Date(endsAtRaw)
    if (!endsAtRaw || Number.isNaN(endsAt.getTime())) {
      return NextResponse.json({ error: '请选择有效的开奖时间' }, { status: 400 })
    }
    if (endsAt.getTime() <= Date.now()) {
      return NextResponse.json({ error: '开奖时间必须晚于当前时间' }, { status: 400 })
    }
    if (!Number.isFinite(winnerCount) || winnerCount < 1 || winnerCount > 100) {
      return NextResponse.json({ error: '中奖人数需在 1-100 之间' }, { status: 400 })
    }

    const content = sanitizeHtml(contentRaw || `🎁 抽奖活动：${prize}`, {
      allowedTags: [],
      allowedAttributes: {},
    })

    const share = await prisma.share.create({
      data: {
        type: 'lottery',
        content,
        userId: auth.userId,
        status: 'approved',
        lotteryPrize: prize,
        lotteryEndsAt: endsAt,
        lotteryWinnerCount: winnerCount,
      },
      select: { id: true, lotteryPrize: true, lotteryEndsAt: true, lotteryWinnerCount: true },
    })

    return NextResponse.json({ lottery: share }, { status: 201 })
  } catch (error: any) {
    console.error('新建抽奖失败:', error)
    return NextResponse.json({ error: '新建失败: ' + error.message }, { status: 500 })
  }
}
