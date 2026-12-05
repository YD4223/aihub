/**
 * GitHub 死链巡检
 *
 * 背景：工具入库时 GitHub 仓库是活的，但之后可能被作者删除、被 GitHub 封禁、
 * 或改成私有。2026-12-05 全库扫描发现 2,847 条在线工具里有 **176 条（6.2%）**
 * 已经是 404 —— 用户点进去直接看到 GitHub 的 404 页面。
 *
 * 这批死链的来源高度集中：
 *   - Roblox 外挂脚本 15 条
 *   - 开源 AI 工具盗版打包 44 条（oobabooga-webui / fooocus-fp8 / swarmui-cuda …）
 *   - 商业软件盗版 6 条（adobe-firefly / chatgpt-desktop / capcut-seedance-win）
 *   - blender 刷星农场 11 条
 * 也就是说死链本身就是垃圾内容的强信号 —— GitHub 主动把它们删了。
 *
 * 用法：
 *   npm run check:dead            # 只报告，不改库
 *   npm run check:dead -- --fix   # 报告并下架（isActive=false，不删数据）
 *
 * 为什么下架而不是删除：仓库可能恢复（改名/重新公开），保留行可以随时改回来；
 * 而 isActive=false 会让工具从 sitemap、列表页、详情页同时消失，效果等同删除。
 */
import { Client } from 'pg'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 加载 .env（tsx 不会自动加载，与 latest-tools-crawler.ts 保持一致）
try {
  const envContent = readFileSync(resolve(process.cwd(), '.env'), 'utf-8')
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq > 0) {
      const key = trimmed.slice(0, eq).trim()
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
      if (!process.env[key]) process.env[key] = val
    }
  }
} catch {
  console.log('⚠️ 未找到 .env，使用系统环境变量')
}

const TOKEN = process.env.GITHUB_TOKEN
const FIX = process.argv.includes('--fix')
const BATCH = 50
const DELAY_MS = 700

interface Target {
  id: number
  name: string
  stars: number
  created: string
  owner: string
  repo: string
}

function parseRepo(url: string): { owner: string; repo: string } | null {
  const m = (url || '').match(/github\.com\/([^/]+)\/([^/?#]+)/i)
  if (!m) return null
  return { owner: m[1], repo: m[2].replace(/\.git$/i, '') }
}

async function gqlExistence(batch: Target[]): Promise<Map<number, boolean>> {
  const parts = batch
    .map((b, i) => `r${i}:repository(owner:${JSON.stringify(b.owner)},name:${JSON.stringify(b.repo)}){name}`)
    .join('\n')
  const query = `query{${parts}}`

  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          'Content-Type': 'application/json',
          'User-Agent': 'aihub-dead-link-check',
        },
        body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(30_000),
      })
      const json: any = await res.json()
      // 有部分 errors 但有 data 时仍然可用（个别仓库权限问题会单独报错）
      if (!json.data) throw new Error(JSON.stringify(json.errors || 'no data').slice(0, 120))
      const out = new Map<number, boolean>()
      batch.forEach((b, i) => {
        const node = json.data[`r${i}`]
        out.set(b.id, node !== null && node !== undefined)
      })
      return out
    } catch (e: any) {
      if (attempt === 4) {
        console.warn(`   ⚠️ 批次失败，跳过 ${batch.length} 条：${e.message?.slice(0, 80)}`)
        return new Map()
      }
      await new Promise(r => setTimeout(r, 3000 * attempt))
    }
  }
  return new Map()
}

async function main() {
  if (!TOKEN) {
    console.error('❌ 缺少 GITHUB_TOKEN')
    process.exit(1)
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 45_000,
  })
  client.on('error', () => {})

  console.log('🔌 连接数据库…')
  await client.connect()

  const { rows } = await client.query<{ id: number; name: string; stars: number; created: Date; githubUrl: string }>(
    `SELECT id, name, stars, "createdAt" AS created, "githubUrl"
     FROM tools
     WHERE "isActive" = true AND "githubUrl" IS NOT NULL AND "githubUrl" <> ''
     ORDER BY id`,
  )

  const targets: Target[] = []
  for (const r of rows) {
    const p = parseRepo(r.githubUrl)
    if (p) targets.push({ id: r.id, name: r.name, stars: r.stars, created: r.created.toISOString().slice(0, 10), ...p })
  }

  console.log(`📦 待检 GitHub 仓库：${targets.length} 个（分 ${Math.ceil(targets.length / BATCH)} 批）\n`)

  const dead: Target[] = []
  let checked = 0

  for (let i = 0; i < targets.length; i += BATCH) {
    const batch = targets.slice(i, i + BATCH)
    const result = await gqlExistence(batch)
    for (const t of batch) {
      if (result.get(t.id) === false) dead.push(t)
    }
    checked += batch.length
    process.stdout.write(`\r   已检 ${checked}/${targets.length}   发现死链 ${dead.length}`)
    await new Promise(r => setTimeout(r, DELAY_MS))
  }

  console.log('\n')

  if (dead.length === 0) {
    console.log('✅ 全部存活，没有死链')
    await client.end()
    return
  }

  dead.sort((a, b) => b.stars - a.stars)
  console.log(`🔗 发现 ${dead.length} 条死链（GitHub 已 404）：\n`)
  for (const t of dead) {
    console.log(`   #${String(t.id).padStart(4)}  ${String(t.stars).padStart(5)}★  ${t.created}  ${t.name}`)
    console.log(`            ${t.owner}/${t.repo}`)
  }

  if (!FIX) {
    console.log(`\n💡 加 --fix 参数执行下架：npm run check:dead -- --fix`)
    await client.end()
    return
  }

  const ids = dead.map(t => t.id)
  const res = await client.query(
    `UPDATE tools SET "isActive" = false, "updatedAt" = NOW() WHERE id = ANY($1::int[]) AND "isActive" = true`,
    [ids],
  )
  console.log(`\n✅ 已下架 ${res.rowCount} 条（isActive=false，数据保留）`)

  const stat = await client.query(
    `SELECT count(*)::int total, count(*) FILTER (WHERE "isActive")::int active FROM tools`,
  )
  console.log(`📊 工具总数 ${stat.rows[0].total}（在线 ${stat.rows[0].active}）`)
  await client.end()
}

main().catch(e => {
  console.error('❌ 巡检失败:', e.message)
  process.exit(1)
})
