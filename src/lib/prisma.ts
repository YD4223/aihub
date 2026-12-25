import { PrismaClient } from '@prisma/client'

function getDatabaseUrl() {
  const url = process.env.DATABASE_URL || ''
  // Supabase Pooler 限制：每个实例最多3个连接，防止 Vercel 多实例撑爆 200 上限
  if (url.includes('connection_limit')) return url
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}connection_limit=3`
}

type PrismaGlobal = typeof globalThis & { __aihubPrisma?: PrismaClient }

// 热更新/多模块引用时复用同一实例，避免重复创建连接池
export const prisma =
  (globalThis as PrismaGlobal).__aihubPrisma ??
  new PrismaClient({
    datasourceUrl: getDatabaseUrl()
  })

if (process.env.NODE_ENV !== 'production') {
  (globalThis as PrismaGlobal).__aihubPrisma = prisma
}
