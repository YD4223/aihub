/**
 * 抽奖核心逻辑：到点结算 / 手动开奖 / 重抽
 * 随机数使用 Node crypto.randomInt（密码学随机），避免前端或 Math.random 可预测
 */
import { randomInt } from 'crypto'
import { prisma } from '@/lib/prisma'

export interface LotteryWinner {
  id: number
  username: string
  avatarUrl: string | null
}

export interface LotteryDrawResult {
  drawnAt: Date
  entryCount: number
  winners: LotteryWinner[]
}

export interface LotteryShareState {
  id: number
  content: string
  lotteryPrize: string | null
  lotteryEndsAt: Date | null
  lotteryWinnerCount: number
  lotteryDrawnAt: Date | null
  entryCount: number
  winners: LotteryWinner[]
}

/** 查出抽奖帖的当前状态（含中奖名单与参与人数） */
export async function getLotteryState(shareId: number): Promise<LotteryShareState | null> {
  const share = await prisma.share.findUnique({
    where: { id: shareId },
    select: {
      id: true,
      content: true,
      type: true,
      status: true,
      lotteryPrize: true,
      lotteryEndsAt: true,
      lotteryWinnerCount: true,
      lotteryDrawnAt: true,
      _count: { select: { lotteryEntries: true } },
      lotteryEntries: {
        where: { isWinner: true },
        select: { user: { select: { id: true, username: true, avatarUrl: true } } },
      },
    },
  })
  if (!share || share.type !== 'lottery') return null
  return {
    id: share.id,
    content: share.content,
    lotteryPrize: share.lotteryPrize,
    lotteryEndsAt: share.lotteryEndsAt,
    lotteryWinnerCount: share.lotteryWinnerCount,
    lotteryDrawnAt: share.lotteryDrawnAt,
    entryCount: share._count.lotteryEntries,
    winners: share.lotteryEntries.map((e) => e.user),
  }
}

/**
 * 开奖（用于到点自动结算或后台手动开奖 / 重抽）
 * @param shareId 抽奖帖 id
 * @param opts.force true = 后台手动开奖/重抽（不受开奖时间与已开奖限制）
 */
export async function drawLottery(
  shareId: number,
  opts: { force?: boolean } = {}
): Promise<LotteryDrawResult | null> {
  const force = Boolean(opts.force)
  const now = new Date()
  const share = await prisma.share.findUnique({
    where: { id: shareId },
    select: {
      id: true,
      type: true,
      status: true,
      lotteryEndsAt: true,
      lotteryDrawnAt: true,
      lotteryWinnerCount: true,
    },
  })
  if (!share || share.type !== 'lottery') return null
  if (share.status !== 'approved') return null
  if (!force) {
    if (share.lotteryDrawnAt) return null
    if (!share.lotteryEndsAt || share.lotteryEndsAt.getTime() > now.getTime()) return null
  }

  return prisma.$transaction(async (tx) => {
    // 用条件更新抢占开奖权，防止并发请求重复开奖
    if (force) {
      await tx.share.update({ where: { id: shareId }, data: { lotteryDrawnAt: now } })
    } else {
      const claimed = await tx.share.updateMany({
        where: { id: shareId, lotteryDrawnAt: null, lotteryEndsAt: { lte: now } },
        data: { lotteryDrawnAt: now },
      })
      if (claimed.count === 0) return null
    }

    const entries = await tx.lotteryEntry.findMany({
      where: { shareId },
      select: { id: true },
    })
    const entryCount = entries.length
    // 无人参与时不开奖名单（winnerCount=0），避免空池抽签越界
    const winnerCount = Math.min(Math.max(1, share.lotteryWinnerCount || 1), entryCount)

    // Fisher-Yates 部分洗牌
    const pool = entries.map((e) => e.id)
    for (let i = 0; i < winnerCount; i++) {
      const j = i + randomInt(pool.length - i)
      const tmp = pool[i]
      pool[i] = pool[j]
      pool[j] = tmp
    }
    const winnerIds = pool.slice(0, winnerCount)

    await tx.lotteryEntry.updateMany({ where: { shareId }, data: { isWinner: false } })
    if (winnerIds.length > 0) {
      await tx.lotteryEntry.updateMany({
        where: { id: { in: winnerIds } },
        data: { isWinner: true },
      })
    }

    const winners = await tx.lotteryEntry.findMany({
      where: { shareId, isWinner: true },
      select: { user: { select: { id: true, username: true, avatarUrl: true } } },
    })

    return {
      drawnAt: now,
      entryCount,
      winners: winners.map((w) => w.user),
    }
  })
}

/** 结算所有已到点但尚未开奖的抽奖（页面访问 / 接口调用时懒触发） */
// 同一实例内 10 秒最多结算一次，避免每次访问抽奖页都全量查库
let lastSettleAt = 0
const SETTLE_THROTTLE_MS = 10_000

export async function settleDueLotteries(): Promise<void> {
  if (Date.now() - lastSettleAt < SETTLE_THROTTLE_MS) return
  lastSettleAt = Date.now()
  try {
    const due = await prisma.share.findMany({
      where: {
        type: 'lottery',
        status: 'approved',
        lotteryDrawnAt: null,
        lotteryEndsAt: { lte: new Date() },
      },
      select: { id: true },
      take: 30,
    })
    for (const row of due) {
      await drawLottery(row.id).catch((e) => {
        console.error('[lottery] 自动开奖失败 shareId=' + row.id, e)
      })
    }
  } catch (e) {
    console.error('[lottery] settleDueLotteries 失败', e)
  }
}
