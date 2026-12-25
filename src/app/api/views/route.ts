import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

const ALLOWED_TARGET_TYPES = ['share', 'tool', 'news']
const MAX_BATCH = 50

// 记录单条浏览（防刷量：同一 IP 24 小时内只计一次）
async function recordOne(targetType: string, targetId: number, ipAddress: string): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)

  const existing = await prisma.$queryRawUnsafe<Array<any>>(
    `SELECT id FROM view_records
     WHERE "targetType" = $1 AND "targetId" = $2
     AND "viewedAt" >= $3::timestamptz
     AND "ipAddress" = $4
     LIMIT 1`,
    targetType, targetId, since.toISOString(), ipAddress
  )
  if (Array.isArray(existing) && existing.length > 0) return false

  // 写入 ipAddress，否则上面的 24 小时去重永远查不到，每次浏览都会重复计数
  await prisma.$executeRawUnsafe(
    `INSERT INTO view_records ("targetType", "targetId", "viewedAt", "ipAddress") VALUES ($1, $2, NOW(), $3)`,
    targetType, targetId, ipAddress
  )

  if (targetType === 'share') {
    await prisma.$executeRawUnsafe(`UPDATE shares SET "viewCount" = "viewCount" + 1 WHERE id = $1`, targetId)
  } else if (targetType === 'tool') {
    await prisma.$executeRawUnsafe(`UPDATE tools SET "viewCount" = "viewCount" + 1 WHERE id = $1`, targetId)
  } else if (targetType === 'news') {
    await prisma.$executeRawUnsafe(`UPDATE news SET "viewCount" = "viewCount" + 1 WHERE id = $1`, targetId)
  }
  return true
}

/**
 * POST /api/views
 * 兼容两种入参：
 *  1) 单条：{ targetType, targetId }
 *  2) 批量：{ items: [{ targetType, targetId }, ...] }（分享列表整页合并为一次请求，省函数调用）
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))

    const xff = request.headers.get('x-forwarded-for')
    const ipAddress = xff ? xff.split(',')[0].trim() : request.headers.get('x-real-ip') || 'unknown'

    const rawItems: Array<{ targetType?: any; targetId?: any }> = Array.isArray(body?.items)
      ? body.items
      : [{ targetType: body?.targetType, targetId: body?.targetId }]

    // 清洗 + 去重 + 限流，避免批量接口被滥用
    const seen = new Set<string>()
    const items = rawItems
      .map((it) => ({
        targetType: String(it?.targetType || ''),
        targetId: parseInt(String(it?.targetId), 10),
      }))
      .filter((it) => ALLOWED_TARGET_TYPES.includes(it.targetType) && Number.isFinite(it.targetId))
      .filter((it) => {
        const key = `${it.targetType}:${it.targetId}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, MAX_BATCH)

    if (items.length === 0) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 })
    }

    let newCount = 0
    for (const it of items) {
      try {
        if (await recordOne(it.targetType, it.targetId, ipAddress)) newCount++
      } catch (e) {
        console.error('记录浏览失败:', e)
      }
    }

    return NextResponse.json({
      success: true,
      count: items.length,
      newCount,
      isNew: newCount > 0,
      message: '浏览记录成功',
    })
  } catch (error: any) {
    console.error('记录浏览失败:', error)
    return NextResponse.json({ error: '记录浏览失败: ' + (error.message || '') }, { status: 500 })
  }
}
