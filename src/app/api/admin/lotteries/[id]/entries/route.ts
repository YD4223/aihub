import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdmin } from '@/lib/auth'

// GET /api/admin/lotteries/[id]/entries  参与名单
export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const params = await props.params
    const shareId = parseInt(params.id)
    if (!Number.isFinite(shareId)) {
      return NextResponse.json({ error: '无效的抽奖 ID' }, { status: 400 })
    }

    const entries = await prisma.lotteryEntry.findMany({
      where: { shareId },
      orderBy: [{ isWinner: 'desc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        isWinner: true,
        createdAt: true,
        user: { select: { id: true, username: true, avatarUrl: true } },
      },
    })

    return NextResponse.json({
      entries: entries.map((e) => ({
        id: e.id,
        isWinner: e.isWinner,
        createdAt: e.createdAt,
        user: e.user,
      })),
      total: entries.length,
    })
  } catch (error: any) {
    console.error('获取参与名单失败:', error)
    return NextResponse.json({ error: '获取失败: ' + error.message }, { status: 500 })
  }
}
