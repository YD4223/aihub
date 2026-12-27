/**
 * 本地脚本用的 .env 加载器。
 * 必须在任何会读取 process.env 的模块（尤其 @/lib/prisma）之前 import，
 * 因为 PrismaClient 在模块加载时就会读取 DATABASE_URL。
 */
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'

const envPath = resolve(process.cwd(), '.env')

if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, 'utf-8')
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex > 0) {
      const key = trimmed.slice(0, eqIndex).trim()
      const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '')
      if (!process.env[key]) process.env[key] = val
    }
  }
  console.log('✅ 已加载 .env 环境变量')
} else {
  console.log('⚠️ 未找到 .env 文件，使用系统环境变量')
}
