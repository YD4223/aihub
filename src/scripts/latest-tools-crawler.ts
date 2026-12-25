/**
 * 最新 AI 工具抓取脚本
 * 数据源只有 GitHub：① 热门高星项目 ② 近 90 天新项目
 * （RSS 资讯由 src/scripts/rss-crawler.ts 负责，本文件原带的一段 RSS 工具抓取从未被调用，已移除）
 */

import { readFileSync } from 'fs'
import { resolve } from 'path'
import { execSync } from 'child_process'
import { prisma } from '@/lib/prisma'
import { autoCategorize } from '@/lib/categorize'
import { isTransientDbError } from '@/lib/db-retry'

// 数据库瞬时错误自动重试（连接池耗尽 P2024 / 网络不可达 P1001 / 连接被关闭等）
async function withRetry<T>(fn: () => Promise<T>, retries = 5): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn()
    } catch (err: any) {
      if (!isTransientDbError(err) || i === retries - 1) throw err
      const wait = 1000 * Math.pow(2, i)  // 1s, 2s, 4s, 8s, 16s
      console.log(`⏳ 数据库瞬时繁忙，${wait / 1000}s 后重试 (${i + 1}/${retries})...`)
      await new Promise(r => setTimeout(r, wait))
    }
  }
  throw new Error('重试次数用尽')
}

// 加载 .env 文件（tsx 不会自动加载）
try {
  const envPath = resolve(process.cwd(), '.env')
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
} catch {
  console.log('⚠️ 未找到 .env 文件，使用系统环境变量')
}

function generateSlug(name: string): string {
  return name.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').slice(0, 50)
}

/** 基础 slug。generateSlug 会把中文等非 ASCII 字符全部清空，此时退化用 GitHub owner-repo */
function makeBaseSlug(name: string, githubUrl?: string): string {
  let slug = generateSlug(name)
  if (!slug) {
    const gh = githubUrl?.match(/github\.com\/([^/]+)\/([^/]+?)\/?$/i)
    if (gh) slug = generateSlug(`${gh[1]}-${gh[2]}`)
  }
  return slug || 'tool'
}

/**
 * 从基础 slug 分配一个本轮内唯一的 slug。
 * 冲突时优先用 owner-repo（同名不同 owner 是不同项目），仍冲突则追加序号。
 * 纯同步执行，调用方须在任何 await 之前调用，避免并发任务拿到同一个 slug。
 */
function allocateSlug(base: string, githubUrl: string | undefined, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base)
    return base
  }
  const gh = githubUrl?.match(/github\.com\/([^/]+)\/([^/]+?)\/?$/i)
  if (gh) {
    const alt = generateSlug(`${gh[1]}-${gh[2]}`)
    if (alt && !used.has(alt)) {
      used.add(alt)
      return alt
    }
  }
  let n = 2
  while (used.has(`${base}-${n}`)) n++
  const slug = `${base}-${n}`
  used.add(slug)
  return slug
}

// Clean text to prevent SQLite hex escape / unicode errors
function cleanText(text: string | undefined | null): string {
  if (!text) return ''
  let result = text
  // Remove literal \uXXXX sequences that are incomplete or invalid (like \ud83e without closing)
  result = result.replace(/\\u[0-9a-fA-F]{0,3}(?![0-9a-fA-F])/g, '')
  // Remove literal \xXX sequences that are incomplete
  result = result.replace(/\\x[0-9a-fA-F]?(?![0-9a-fA-F])/g, '')
  // Remove control characters
  result = result.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  // Remove lone surrogate characters
  result = result.replace(/[\uD800-\uDFFF]/g, '')
  return result.slice(0, 500)
}

/**
 * 过滤 fork farm：同一批次内「同名 + owner 各不相同」的仓库达到 3 个以上，
 * 基本可判定为刷量农场。真实项目不会出现多个不同 owner 同日使用同一个仓库名，
 * 而农场会用大量账号 fork 同一个仓库、改描述来占满 GitHub 搜索结果。
 * 实例：2026-11-15 一次抓到 19 个不同账号的 "GitHub-Copilot-app"。
 */
export function dropForkFarms<T extends { name?: string; githubUrl?: string }>(tools: T[]): T[] {
  const groups = new Map<string, T[]>()
  for (const t of tools) {
    const key = (t.name || '').trim().toLowerCase()
    if (!key) continue
    const arr = groups.get(key)
    if (arr) arr.push(t)
    else groups.set(key, [t])
  }
  const spam = new Set<T>()
  for (const group of groups.values()) {
    if (group.length < 3) continue
    const owners = new Set(
      group
        .map(t => t.githubUrl?.match(/github\.com\/([^/]+)\//i)?.[1]?.toLowerCase())
        .filter(Boolean) as string[]
    )
    if (owners.size >= 3) group.forEach(t => spam.add(t))
  }
  if (spam.size > 0) {
    console.log(`🧹 过滤疑似 fork farm: ${spam.size} 条（同名不同 owner 批量刷榜）`)
  }
  return tools.filter(t => !spam.has(t))
}

/**
 * 过滤 API 转售 SEO 农场：同一团伙用大量新注册账号批量建仓库，把
 * 「模型名 + api/gateway/prompts」堆进仓库名与描述，抢占模型名的搜索流量。
 * 这类仓库 stars 靠刷、描述是报价单，对导航站是纯噪音。
 * 2026-11-15 全库排查出 77 条，命中四条规则，误杀 0（34 个知名 owner 项目全未命中）。
 */
export function dropSeoFarms<T extends { name?: string; githubUrl?: string; shortDesc?: string; description?: string; tags?: string; topicsAll?: string }>(tools: T[]): T[] {
  // 规则A：归一化后模型名重复两遍，如 seedance2.5-seedance-2.5-api-cn → seedance25 ×2
  const repeatTwice = (name: string): boolean => {
    const n = name.toLowerCase().replace(/[^a-z0-9]/g, '')
    for (let len = Math.floor(n.length / 2); len >= 6; len--) {
      if (n.slice(0, len) === n.slice(len, len * 2)) return true
    }
    return false
  }

  // 规则B：apimart 批量账号 或 official-api-(ja|cn|ko) 后缀
  const isMarketingOwner = (t: T): boolean => {
    const owner = (t.githubUrl?.match(/github\.com\/([^/]+)\//i)?.[1] || '').toLowerCase()
    return /^apimart/.test(owner) || /official-api-(ja|cn|ko)$/i.test(t.name || '')
  }

  // 规则C：描述是 API 报价单，如「$0.0961/秒 + OpenAI 兼容网关 + 最低充值 1 美元」
  // 价格必须是「小数单价」或「按秒/按张」这类计量词。
  // 不能用泛化的 `$\d` 匹配：真实项目也会写硬件价格，如
  // esp32-iphone-agent 的「a $7 ESP32 … any OpenAI-compatible vision model」
  // 会被误判（4,983★ 真实项目），农场用的是 $0.0961 这种小数单价。
  const isSoftAd = (t: T): boolean => {
    const d = `${t.shortDesc || ''} ${t.description || ''}`.toLowerCase()
    const hasPrice = /\$\s?\d+\.\d{2,}|per[- ]?second|per[- ]?image|每秒|每张|起充|最低充值/.test(d)
    const hasSell = /model id|模型\s*id|gateway key|openai\s*兼容|openai-compatible|compatible api/.test(d)
    return hasPrice && hasSell
  }

  // 规则D：名字连字符堆砌 ≥3 段 + 变现后缀 + 版本号，且描述提到 model id
  const isNameStacked = (t: T): boolean => {
    const name = t.name || ''
    const segs = name.toLowerCase().split(/[-_\s]+/).filter(Boolean)
    const hasMoneyWord = /(^|-)(api|gateway|prompts?|4k|2k)(-|$)|official-api/i.test(name)
    const hasVersion = /\d/.test(name)
    const descModelId = /model id|模型\s*id|model-id/i.test(`${t.shortDesc || ''} ${t.description || ''}`)
    return segs.length >= 3 && hasMoneyWord && hasVersion && descModelId
  }

  // 规则E：名字/描述/tags 里带 apimart 指纹。
  // 该团伙把 GitHub topics 设成 apimart 蹭流量，换了 owner 名也藏不住。
  // 实例：2026-11-18 的 fujc683，一个账号 23 个仓库，topics 全带 apimart
  const hasApimartMark = (t: T): boolean =>
    /apimart/i.test(`${t.name || ''} ${t.tags || ''} ${t.shortDesc || ''} ${t.description || ''}`)

  // 规则F：同一批次里单个 owner 批量建仓，且仓库名高度同前缀。
  // 真实公司偶尔一次发多个仓库，但名字不会同前缀堆砌；
  // 农场是「模型名 + 变现后缀」批量生成，前缀必然高度重合。
  // 实例：fujc683 的 gpt-image-2-6-*（14 个）/ seedance-2-5-flash-*（9 个）
  // 注意：一个 owner 可能有多个系列，不能对所有名字求一次共同前缀（会得 0），
  // 必须按「前 10 字符」分组，任一组达到 4 个即判定该 owner 为批量号，其候选全部丢弃。
  const byOwner = new Map<string, T[]>()
  for (const t of tools) {
    const owner = (t.githubUrl?.match(/github\.com\/([^/]+)\//i)?.[1] || '').toLowerCase()
    if (!owner) continue
    const arr = byOwner.get(owner)
    if (arr) arr.push(t)
    else byOwner.set(owner, [t])
  }
  const ownerSpam = new Set<T>()
  for (const group of byOwner.values()) {
    if (group.length < 4) continue
    const byPrefix = new Map<string, T[]>()
    for (const t of group) {
      const key = (t.name || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)
      if (key.length < 10) continue
      const arr = byPrefix.get(key)
      if (arr) arr.push(t)
      else byPrefix.set(key, [t])
    }
    let batch = false
    for (const sub of byPrefix.values()) {
      if (sub.length >= 4) { batch = true; break }
    }
    if (batch) group.forEach(t => ownerSpam.add(t))
  }

  // 规则G：topics 批量堆「仓库名-营销词」。
  // 2026-12-25 出现的克隆农场：为 milvus / qdrant / langgraph 等知名项目建同名仓库，
  // owner 是随机个人号、⭐集中在 263~269、仓库创建同一天、Rust + ~1.3MB + NOASSERTION，
  // 但 topics 里塞满 `milvus-desktop / milvus-tutorial / milvus-ultimate / milvus-review /
  // milvus-premium / milvus-portable / milvus-windows-11 / milvus-comparison ...`。
  // 真项目不会给自己贴 3 个以上这种「变现/教程/对比」后缀。
  const CLONE_TOPIC_SUFFIX = /-(desktop|premium|portable|ultimate|review|tutorial|tutorials|complete|features|windows-11|latest|update|comparison|alternative|for-beginners|basics|setup-guide|system-requirements|installation-guide|workflow-tips|advanced-tutorial|unlocker)$/i
  const isTopicFarm = (t: T): boolean => {
    const list = `${t.topicsAll || t.tags || ''}`
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean)
    if (list.length === 0) return false
    const suffixHits = list.filter(x => CLONE_TOPIC_SUFFIX.test(x)).length
    const nameKey = (t.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    const nameDup = nameKey ? list.filter(x => x === nameKey || x.startsWith(`${nameKey}-`)).length : 0
    return suffixHits >= 3 || nameDup >= 4
  }

  const spam = new Set<T>()
  for (const t of tools) {
    const name = t.name || ''
    if (repeatTwice(name) || isMarketingOwner(t) || isSoftAd(t) || isNameStacked(t) ||
        hasApimartMark(t) || ownerSpam.has(t) || isTopicFarm(t)) spam.add(t)
  }
  if (spam.size > 0) {
    console.log(`🧹 过滤 API 转售 / 克隆 SEO 农场: ${spam.size} 条（模型名堆砌/报价单/topics 堆砌）`)
    spam.forEach(t => console.log(`   跳过: ${t.name}`))
  }
  return tools.filter(t => !spam.has(t))
}

/**
 * 过滤盗版 / 破解 / 外挂分发：这类仓库发布商业软件的破解安装包或游戏作弊器。
 * 对导航站是「法律 + 安全」双重风险——破解包普遍捆绑木马，而导航站是导流入口。
 * 2026-11-20 全库排查出 8 条，误杀 0。
 * 实例：
 *   adobe-acrobat-pdf-desktop  topics 含 acrobat-for-free-2026 / acrobat-no-limits
 *   copilot-emulator-patch     描述「无需订阅即可获得高级功能」
 *   axion-cs2-rage-cheat       CS2 外挂
 *   stable-diffusion-crack-2026
 * 注意：`crack` 单独不能判——计算机视觉里 crack 指「裂缝检测」（concrete-crack-detection
 * 是真实项目）。所以必须跟 version/download/free/年份 这类变现词组合。
 */
export function dropPiracy<T extends { name?: string; shortDesc?: string; description?: string; tags?: string; topicsAll?: string }>(tools: T[]): T[] {
  const textOf = (t: T) => `${t.name || ''} ${t.tags || ''} ${t.shortDesc || ''} ${t.description || ''}`

  /**
   * topics 变现后缀堆砌：盗版分发的固定动作，把同一个名字换 4~6 种营销词全贴一遍。
   * 实例（2026-11-25 批次）：
   *   play-ht-pro-2026 → play-ht-pro-2026-download / -free / -installer / -setup / -windows
   *   matlab-r2024b     → matlab-r2024b-free / -installer / -setup
   * 真项目不会这么贴标签。注意**不能**把 windows-10 / windows-11 算进营销词——
   * 真实 Windows 桌面应用普遍带这两个 tag，会大批误杀。
   *
   * 注意 `tags` 在两条链路里格式不同：爬虫传来的 `topicsAll` 是逗号分隔，
   * 从库里读出来的是 JSON 数组字符串。两种都要能解析，否则规则正好在线上失效。
   */
  const MARKETING_SUFFIX = /[-_](free|download|installer|setup|cracked?|nulled|full-version|alternative|no-limits)$/i
  const parseTagList = (raw: string | undefined): string[] => {
    if (!raw) return []
    try {
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) return arr.filter((x: any) => typeof x === 'string')
    } catch {
      /* 不是 JSON，按逗号分隔处理 */
    }
    return raw.split(',').map(s => s.trim()).filter(Boolean)
  }
  const countMarketingTags = (raw: string | undefined): number =>
    parseTagList(raw).filter(x => MARKETING_SUFFIX.test(x)).length

  const RULES: Array<[RegExp, string]> = [
    // 破解版/注册机/激活器（必须带变现词，避免误杀「裂缝检测」类项目）
    // 不能用裸 `activator`：GitHub topics 里被滥用成通用标签，
    // 实测会把 mindact-agent（AI 代理）、grizl-fabric-observability（Azure KQL 库）误判
    [/crack(ed)?[-_ ]?(version|download|free|pro|20\d\d)|keygen|warez|nulled[-_ ]?(app|version|edition|script)|(kms|office|windows|acrobat)[-_ ]?(activator|loader|patch)/i, '破解版'],
    // 明码标价的「免费/无限制」
    [/(^|-)for-free-20\d\d|no-limits|emulator-patch|unlimited[-_ ](license|activation|rage|health|ammo)/i, '免订阅/游戏作弊'],
    // 中文破解话术
    [/破解|注册机|激活码|激活工具|绿色版|免激活|产品密钥/, '中文破解'],
  ]
  // 规则只测仓库名：名字以 desktop/setup/installer 结尾才算「盗版安装包」。
  // 不能拿拼上 tags+描述的大字符串去测 `$` —— 那样永远匹配不到（2026-11-20 踩过）
  const PIRACY_NAME_RE = /(adobe|acrobat|photoshop|pro-?tools|beyond-compare|pixverse|leonardo-ai|figma|office|matlab)[-_ ]?.*[-_ ](desktop|setup|installer)$/i

  const spam = new Set<T>()
  for (const t of tools) {
    const all = textOf(t)
    // 每个词都必须带词边界：裸 `rage-bot` 会命中 Arbi**trage-Bot**（MEV 套利机器人，1.4k★）
    const hasCheatTool = /cheat[-_ ]?engine|\baimbot\b|\bwallhack\b|\btriggerbot\b|\brage[-_ ]?bot\b|\bhwid[-_ ]?spoofer\b/i.test(all)
    // 游戏外挂：游戏名 + 作弊词同时出现即判（单看 cheat 会误杀 git cheat sheet 类项目）
    const isGameCheat = /\b(cs2|csgo|cs-go|valorant|fortnite|apex-legends|gta-v)\b/i.test(all) &&
      /\b(cheat|hack|aimbot|triggerbot|rage[-_ ]?bot|esp[-_ ]?wallhack)\b/i.test(all)
    if (isGameCheat || hasCheatTool) { spam.add(t); console.log(`   跳过(作弊工具): ${t.name}`); continue }
    if (PIRACY_NAME_RE.test(t.name || '')) { spam.add(t); console.log(`   跳过(商业软件盗版包): ${t.name}`); continue }
    // topics 里堆了 3 个以上变现后缀 → 盗版分发的固定动作
    // 优先看 topicsAll（完整的 5 个 topic），tags 只有前 3 个会漏
    if (countMarketingTags(t.topicsAll || t.tags) >= 3) { spam.add(t); console.log(`   跳过(盗版topics收割): ${t.name}`); continue }
    for (const [re, label] of RULES) {
      if (re.test(all)) { spam.add(t); console.log(`   跳过(${label}): ${t.name}`); break }
    }
  }
  if (spam.size > 0) console.log(`🧹 过滤盗版/破解/外挂: ${spam.size} 条`)
  return tools.filter(t => !spam.has(t))
}

/**
 * 过滤刷星农场：真项目涨到 100 星必然有人 fork、有人 watch。
 * `stars>=100 且 forks=0 且 watchers=0` 是刷星的硬特征——它跟项目好不好无关，
 * 是「星是买的、代码没人用」的数学证据。
 * 但单靠这一条会误杀「内容真实、星被买过」的项目（实测 6/6 命中都是有 1~33MB
 * 真实代码的项目），所以必须叠加**体量**：农场批量生成的空壳只有几十到几百 KB。
 *
 * 2026-11-20 闭环验证（库内 2,042 个 GitHub 项目 + 已删的 8 条垃圾正样本）：
 *   正样本全部命中；负样本仅额外命中 1 条（revana-js，38KB 的 API 中转马甲，
 *   star 同样是刷的），真实项目 0 误杀。
 *
 * 注：不做 owner 关注数/仓库数判定 —— 那些字段要在 GraphQL 里对每个 repo 展开
 * connection，会直接把 search 查询撞上复杂度上限（实测第 2/5 组报
 * Resource limits exceeded），得不偿失。
 */
export function dropStarFarms<T extends { name?: string; stars?: number; forks?: number; watchers?: number; sizeKB?: number; websiteUrl?: string; license?: string; language?: string }>(tools: T[]): T[] {
  const spam = new Set<T>()
  for (const t of tools) {
    const stars = t.stars || 0
    if (stars < 100) continue
    if ((t.forks ?? 0) > 0 || (t.watchers ?? 0) > 0) continue
    // 缺字段的旧调用方（手工导入）不拿缺失当证据
    if (t.sizeKB === undefined) continue
    // 有真实代码体量的项目放过：刷星归刷星，内容本身对导航站有价值。
    // 门槛定 200KB —— 实测 270KB 的 VibeCodingAssistant（GPL-3.0 / TypeScript /
    // 首页留空，479★/0fork/0watch）功能真实，只是星被刷过，不该删。
    // 200KB 以下的空壳才是批量生成的农场（实测垃圾样本 111~159KB）。
    //
    // 但 2026-11-25 出现新变种：盗版分发把包装做到 240~330KB，正好卡在 200KB 门槛外。
    // 它们的硬指纹是 **github.io 落地页**（真项目即便刷星也不会用 GitHub Pages 卖软件）：
    //   play-ht-pro-2026    290KB  shashanks44.github.io/play-ht-pro-2026/
    //   putty               256KB  ruslanxue.github.io/putty/      （Rust + NOASSERTION 伪装）
    //   matlab-r2024b       271KB  volkannowak.github.io/matlab-r2024b/
    // 真项目对照组 VibeCodingAssistant：首页为空、GPL-3.0，不会被误判。
    //
    // 另一条新指纹：**没有许可证**。批量生成的空壳不会去选协议，licenseInfo 是 NONE。
    // 实测 163★ 那一批（crypto-accumulation-scanner / echomind-voice-assistant /
    // interview-copilot，281~326KB）全是 NONE；而真项目对照组都有明确协议：
    //   VibeCodingAssistant 270KB GPL-3.0、EvalForge 380KB MIT —— 都安全放过。
    //
    // 第三条：**主语言是 HTML**。卖家把页面做成 HTML 营销页（不是真正编译的代码），
    // 即便选了 MIT 也藏不住。真项目对照组是 Python / TypeScript。
    const isGhPages = /\.github\.io(\/|$)/i.test(t.websiteUrl || '')
    const noLicense = !t.license || t.license === 'NONE' || t.license === 'NOASSERTION'
    const isHtmlShell = (t.language || '').toUpperCase() === 'HTML' && t.sizeKB < 550
    // 2026-12-25 克隆农场把包装到 ~1.3MB（Rust 空壳 + 无协议 + github.io 落地页）绕开 400KB 门槛。
    // 真项目不会同时满足「100+★ / 0 fork / 0 watch / github.io 卖货页」或「无协议 + 0 fork + <2MB」。
    // 农场（2026-12-25）包装到 ~1.3MB 后同时踩「github.io 落地页 + 无协议」；只认这个组合，
    // 避免误杀「有真实代码、只是把 github.io 当 demo 页」的项目。
    const isFarm = t.sizeKB < 200 || (isGhPages && noLicense && t.sizeKB < 3000) || (noLicense && t.sizeKB < 400) || isHtmlShell
    if (!isFarm) continue
    spam.add(t)
    const why = t.sizeKB < 200 ? '' : isGhPages ? '/gh-pages+无协议' : noLicense ? '/无协议' : '/HTML壳'
    console.log(`   跳过(刷星 ${stars}★/0fork/0watch/${t.sizeKB}KB${why}): ${t.name}`)
  }
  if (spam.size > 0) console.log(`🧹 过滤刷星农场: ${spam.size} 条`)
  return tools.filter(t => !spam.has(t))
}

/**
 * 过滤成人 / NSFW 垃圾站：这类仓库用刷星 + 关键词堆砌做 SEO（成人图/视频生成器、
 * AI 女友、uncensored 视频 API 等），对导航站是内容风险 + 品牌风险。
 * 只匹配明确成人词（不单匹配 `uncensored`，避免误杀「无审查本地大模型」），
 * 且**只看仓库名 + topics/tags**，不看描述——否则 SD 提示词工具里写「NSFW 安全模式」
 * 这类正常描述会被误杀（实测 SD-Anima-Prompt-Studio 就是这种情况）。
 */
export function dropAdult<T extends { name?: string; shortDesc?: string; description?: string; tags?: string; topicsAll?: string }>(tools: T[]): T[] {
  const ADULT_RE = /(\bnsfw\b|\bporn\b|\bxxx\b|\bhentai\b|\brule34\b|\bnudity\b|\bnude\b|\bfuta(nari)?\b|\bonlyfans\b|\berotic\b|\bsextoys?\b|\bai[- ]girlfriend\b|\bai[- ]waifu\b|\b18\+\b|无审查|成人(向|内容|视频|图像|ai)|色情|裸体|情色)/i
  const spam = new Set<T>()
  for (const t of tools) {
    const text = `${t.name || ''} ${t.tags || ''} ${t.topicsAll || ''}`
    if (ADULT_RE.test(text)) spam.add(t)
  }
  if (spam.size > 0) {
    console.log(`🧹 过滤成人/NSFW 垃圾: ${spam.size} 条`)
    spam.forEach(t => console.log(`   跳过: ${t.name}`))
  }
  return tools.filter(t => !spam.has(t))
}

/**
 * 过滤冒名克隆：用知名开源项目的仓库名、但 owner 不是官方账号。
 * 2026-12-25 实测：milvus / llamaindex / qdrant / langgraph / anythingllm / localai / dspy …
 * 30 个克隆同一天创建，owner 全是随机个人号。按「名称→官方 owner」白名单比对，
 * owner 不匹配（且不在官方组织下）直接丢弃。
 */
export function dropImpostors<T extends { name?: string; githubUrl?: string }>(tools: T[]): T[] {
  // key: 仓库名小写；value: 可接受的官方 owner 列表（小写，>1 个是因为官方组织改名/迁移）
  const OFFICIAL_OWNERS: Record<string, string[]> = {
    'milvus': ['milvus-io'], 'llamaindex': ['run-llama'], 'qdrant': ['qdrant'],
    'langgraph': ['langchain-ai'], 'langchain': ['langchain-ai'],
    'anythingllm': ['mintplex-labs'], 'localai': ['mudler'], 'dspy': ['stanfordnlp'],
    'xinference': ['xorbitsai'], 'koboldcpp': ['lostruins'], 'promptfoo': ['promptfoo'],
    'typechat': ['microsoft'], 'guidance': ['guidance-ai'], 'phidata': ['agno-agi'],
    'agno': ['agno-agi'], 'agent-os': ['buildermethods'], 'chatdev': ['openbmb'],
    'void': ['voideditor'], 'void-editor': ['voideditor'], 'vectara': ['vectara'],
    'vespa': ['vespa-engine'], 'turbopuffer': ['turbopuffer'], 'refact': ['smallcloudai'],
    'refact-ai': ['smallcloudai'], 'pinecone-cli': ['pinecone-io'], 'ollama': ['ollama'],
    'open-webui': ['open-webui'], 'dify': ['langgenius'], 'n8n': ['n8n-io'],
    'vllm': ['vllm-project'], 'autogen': ['microsoft'], 'crewai': ['crewaiinc'],
    'ragflow': ['infiniflow'], 'lobe-chat': ['lobehub'], 'chatbox': ['chatboxai', 'bin-huang'],
    'flowise': ['flowiseai'], 'langflow': ['langflow-ai'], 'sglang': ['sgl-project'],
    'unsloth': ['unslothai'], 'litellm': ['berriai'], 'continue': ['continuedev'],
    'aider': ['aider-ai'], 'open-interpreter': ['openinterpreter'], 'mem0': ['mem0ai'],
    'firecrawl': ['firecrawl'], 'crawl4ai': ['unclecode'], 'browser-use': ['browser-use'],
    'openhands': ['openhands', 'all-hands-ai'], 'comfyui': ['comfy-org', 'comfyanonymous'],
    'stable-diffusion-webui': ['automatic1111'], 'llama.cpp': ['ggml-org', 'ggerganov'],
    'text-generation-webui': ['oobabooga'], 'sillytavern': ['sillytavern'],
    'gpt4free': ['xtekky'], 'devika': ['stitionai'],
    'jan': ['janhq'], 'jan-ai': ['janhq'],
    'msty': ['msty-app'], 'chatbot-ui': ['mckaywrigley'], 'librechat': ['danny-avila'],
  }
  const spam = new Set<T>()
  for (const t of tools) {
    const key = (t.name || '').trim().toLowerCase()
    const official = OFFICIAL_OWNERS[key]
    if (!official) continue
    const owner = (t.githubUrl?.match(/github\.com\/([^/]+)\//i)?.[1] || '').toLowerCase()
    if (!owner || !official.includes(owner)) {
      spam.add(t)
      console.log(`   跳过(冒名 ${official.join('|')}/${key}): ${owner}/${t.name}`)
    }
  }
  if (spam.size > 0) console.log(`🧹 过滤冒名克隆: ${spam.size} 条`)
  return tools.filter(t => !spam.has(t))
}

async function saveTools(rawTools: any[]) {
  let saved = 0
  let skipped = 0

  const tools = dropStarFarms(dropPiracy(dropSeoFarms(dropForkFarms(dropAdult(dropImpostors(rawTools))))))
  if (tools.length === 0) return { saved, skipped }
  
  // 第一步：批量预查所有 slug、websiteUrl、githubUrl（1次查询代替 N 次逐条查询）
  const slugs = tools.map(t => generateSlug(t.name))
  const urls = tools.flatMap(t => [t.websiteUrl, t.githubUrl].filter(Boolean) as string[])
  
  const existingTools = await withRetry(() => prisma.tool.findMany({
    where: {
      OR: [
        { slug: { in: slugs } },
        ...(urls.length > 0 ? [{ websiteUrl: { in: urls } }] : []),
        ...(urls.length > 0 ? [{ githubUrl: { in: urls } }] : []),
      ]
    },
    select: { id: true, slug: true, name: true, websiteUrl: true, githubUrl: true }
  }))
  // URL 统一归一化（去尾斜杠 + 小写），与 main() 判重口径一致；
  // 两边口径不同会导致「main 认为重复、这里认为不重复」进而插入重复记录
  const normUrl = (u?: string | null) => (u ? u.replace(/\/$/, '').toLowerCase() : '')
  const existingSlugs = new Set(existingTools.map(t => t.slug))
  const existingUrls = new Set(
    existingTools.flatMap(t => [normUrl(t.websiteUrl), normUrl(t.githubUrl)]).filter(Boolean)
  )
  const existingNames = new Set(existingTools.map(t => t.name.toLowerCase()))
  const existingMap = new Map(existingTools.map(t => [t.slug, t]))
  
  // 预缓存"其他工具"分类（避免并行时争抢连接）
  let otherCategoryId: number | null = null
  try {
    const other = await withRetry(() => prisma.category.findFirst({ where: { name: '其他工具' } }))
    otherCategoryId = other?.id || null
  } catch {}
  
  // 第二步：分批并行处理（每批3个，不超过连接池限制）
  const CONCURRENCY = 3
  const results: { status: string; name: string }[] = []
  // 已占用的 slug = 数据库已有 + 本轮已分配。原实现只用创建前的快照，
  // 同一次运行里两个同名项目会算出同一个 slug，第二个必然撞 P2002
  const usedSlugs = new Set(existingSlugs)
  
  for (let i = 0; i < tools.length; i += CONCURRENCY) {
    const batch = tools.slice(i, i + CONCURRENCY)
    const batchResults = await Promise.all(batch.map(async (tool) => {
      // 先用基础 slug 做去重判断（不受后续编号影响）
      const base = makeBaseSlug(tool.name, tool.githubUrl)
      const ghKey = normUrl(tool.githubUrl)
      const wKey = normUrl(tool.websiteUrl)
      // 创建成功后立即记入本轮去重集合，避免同批其他条目（URL 大小写不同 / 同名）重复插入
      const markCreated = (finalSlug: string) => {
        if (ghKey) existingUrls.add(ghKey)
        if (wKey) existingUrls.add(wKey)
        existingSlugs.add(finalSlug)
        existingNames.add((tool.name || '').toLowerCase())
      }

      // 判重只认 URL（同一项目才跳过）。slug 撞车不等于同一项目——
      // 同名不同 owner 是不同的仓库，交给 allocateSlug 分配新 slug，不能直接丢弃
      const isDuplicate = (ghKey && existingUrls.has(ghKey)) ||
        (wKey && existingUrls.has(wKey)) ||
        (!ghKey && existingNames.has((tool.name || '').toLowerCase()))

      if (isDuplicate) {
        const existing = existingTools.find(t =>
          (ghKey && normUrl(t.githubUrl) === ghKey) || (wKey && normUrl(t.websiteUrl) === wKey)
        )
        if (existing) {
          try {
            await withRetry(() => prisma.tool.update({
              where: { id: existing.id },
              data: { publishedAt: tool.publishedAt ? new Date(tool.publishedAt) : undefined }
            }))
          } catch {}
        }
        return { status: 'skipped', name: tool.name }
      }
      
      // 去重通过后再分配本轮唯一的 slug（同步完成，不与其他并发任务交错）
      const slug = allocateSlug(base, tool.githubUrl, usedSlugs)

      // 自动分类（纯本地关键词匹配，很快）
      let categoryId = null
      try {
        categoryId = await autoCategorize({
          name: tool.name,
          description: tool.shortDesc || tool.description,
          tags: tool.tags,
        })
      } catch {}
      
      if (!categoryId) {
        categoryId = otherCategoryId
      }
      
      const desc = tool.shortDesc || tool.description || ''
      
      const data = {
        name: cleanText(tool.name),
        slug,
        // 有内容就写 description：原先只在 >110 字时才写，导致短描述工具
        // description 永久为空（翻译流程只翻译已存在字段，补不回来）
        ...(desc.trim() ? { description: desc } : {}),
        shortDesc: desc.slice(0, 100),
        websiteUrl: tool.websiteUrl || '',
        githubUrl: tool.githubUrl || '',
        stars: tool.stars || 0, upvotes: 0,
        isOpenSource: tool.isOpenSource,
        tags: cleanText(tool.tags), source: cleanText(tool.source),
        sourceUrl: cleanText(tool.sourceUrl),
        publishedAt: tool.publishedAt ? new Date(tool.publishedAt) : new Date(),
        categoryId, status: 'approved', isActive: true
      }

      try {
        await withRetry(() => prisma.tool.create({ data }))
        markCreated(slug)
        return { status: 'saved', name: tool.name }
      } catch (e: any) {
        // 兜底：分配后数据库又出现同 slug（并发写入）时，换带序号的 slug 再试一次。
        // 单条失败绝不能拖垮整批 Promise.all，否则已成功的条目也统计不到
        if (e?.code === 'P2002') {
          const fallback = allocateSlug(`${base}-${Date.now().toString(36)}`, tool.githubUrl, usedSlugs)
          try {
            await withRetry(() => prisma.tool.create({ data: { ...data, slug: fallback } }))
            markCreated(fallback)
            return { status: 'saved', name: tool.name }
          } catch {}
        }
        console.log(`⚠️ 保存失败已跳过: ${tool.name} (${e?.code || e?.message || 'unknown'})`)
        return { status: 'failed', name: tool.name }
      }
    }))
    results.push(...batchResults)
  }
  
  let failed = 0
  for (const r of results) {
    if (r.status === 'saved') {
      saved++
      console.log(`✅ 已保存: ${r.name}`)
    } else if (r.status === 'failed') {
      failed++
    } else {
      skipped++
    }
  }
  if (failed > 0) console.log(`⚠️ 失败 ${failed} 条（已逐条跳过，未影响其他条目）`)
  
  return { saved, skipped }
}

async function main() {
  console.log('🚀 === 开始抓取 AI 工具 ===')
  console.log(`📅 时间: ${new Date().toLocaleString()}\n`)

  // =========================================================
  // 阶段 1: 查询现有数据库，准备去重
  // =========================================================
  console.log('📦 查询现有工具列表...')
  const existingTools = await withRetry(() => prisma.tool.findMany({
    select: { slug: true, name: true, githubUrl: true, websiteUrl: true },
  }))
  const existingUrls = new Set<string>()
  const existingNames = new Set<string>()
  for (const t of existingTools) {
    existingNames.add(t.name.toLowerCase())
    if (t.githubUrl) existingUrls.add(t.githubUrl.replace(/\/$/, '').toLowerCase())
    if (t.websiteUrl) existingUrls.add(t.websiteUrl.replace(/\/$/, '').toLowerCase())
  }
  console.log(`📊 数据库已有 ${existingTools.length} 个工具\n`)

  // =========================================================
  // 阶段 2: 爬取热门项目（补缺口）
  // =========================================================
  console.log('🔥 === 阶段 1: 爬取热门项目（补缺口） ===')
  let hotTools: any[] = []
  try {
    console.log('📦 启动 GitHub 热门搜索子进程...')
    const result = execSync('npx tsx src/scripts/github-search.ts --hot', {
      cwd: process.cwd(),
      encoding: 'utf-8',
      timeout: 180000,
      env: { ...process.env },
    })
    const jsonMatch = result.match(/__GITHUB_RESULTS__=([\s\S]+?)=__END__/)
    if (jsonMatch) {
      hotTools = JSON.parse(jsonMatch[1])
    }
  } catch (err) {
    console.error('❌ 热门搜索子进程失败:', err instanceof Error ? err.message : err)
  }

  // 过滤掉已存在的
  const hotNew = hotTools.filter(t => {
    const name = t.name?.toLowerCase() || ''
    const ghUrl = t.githubUrl?.replace(/\/$/, '').toLowerCase() || ''
    const wUrl = t.websiteUrl?.replace(/\/$/, '').toLowerCase() || ''
    if (existingUrls.has(ghUrl) || existingUrls.has(wUrl)) return false
    // 有 githubUrl 时只认 URL：同名不同仓库是不同项目（如 EvoMap/AutoResearch 与 karpathy/autoresearch），
    // 按裸名比对会把它们误挡在库外
    if (!ghUrl && existingNames.has(name)) return false
    return true
  })
  console.log(`\n🔥 热门项目: 共获取 ${hotTools.length}，新增 ${hotNew.length}\n`)

  let hotSaved = 0, hotSkipped = 0
  if (hotNew.length > 0) {
    const result = await saveTools(hotNew)
    hotSaved = result.saved
    hotSkipped = result.skipped
    // 把新增的加入去重集合，避免阶段3重复
    for (const t of hotNew) {
      existingNames.add(t.name?.toLowerCase() || '')
      if (t.githubUrl) existingUrls.add(t.githubUrl.replace(/\/$/, '').toLowerCase())
      if (t.websiteUrl) existingUrls.add(t.websiteUrl.replace(/\/$/, '').toLowerCase())
    }
  }

  // =========================================================
  // 阶段 3: 爬取近期新项目
  // =========================================================
  console.log('📦 === 阶段 2: 爬取近期新项目 ===')
  let githubTools: any[] = []
  try {
    console.log('📦 启动 GitHub 近期搜索子进程...')
    const result = execSync('npx tsx src/scripts/github-search.ts', {
      cwd: process.cwd(),
      encoding: 'utf-8',
      timeout: 180000,
      env: { ...process.env },
    })
    const jsonMatch = result.match(/__GITHUB_RESULTS__=([\s\S]+?)=__END__/)
    if (jsonMatch) {
      githubTools = JSON.parse(jsonMatch[1])
    }
  } catch (err) {
    console.error('❌ GitHub 近期搜索子进程失败:', err instanceof Error ? err.message : err)
  }

  // 过滤掉已存在的
  const recentNew = githubTools.filter(t => {
    const name = t.name?.toLowerCase() || ''
    const ghUrl = t.githubUrl?.replace(/\/$/, '').toLowerCase() || ''
    const wUrl = t.websiteUrl?.replace(/\/$/, '').toLowerCase() || ''
    if (existingUrls.has(ghUrl) || existingUrls.has(wUrl)) return false
    if (!ghUrl && existingNames.has(name)) return false
    return true
  })
  console.log(`\n📦 近期项目: 共获取 ${githubTools.length}，新增 ${recentNew.length}\n`)

  // =========================================================
  // 阶段 4: 去重合并并保存
  // =========================================================
  const allNewTools = [...recentNew]
  const uniqueTools = allNewTools.filter((tool, index, self) =>
    index === self.findIndex(t => {
      // 同一轮里去重也以 githubUrl 为准，没有 URL 才退回按名字
      if (tool.githubUrl && t.githubUrl) {
        return t.githubUrl.replace(/\/$/, '').toLowerCase() === tool.githubUrl.replace(/\/$/, '').toLowerCase()
      }
      return t.name === tool.name || (t.websiteUrl && tool.websiteUrl && t.websiteUrl === tool.websiteUrl)
    })
  )

  console.log(`\n📊 共获取 ${uniqueTools.length} 个唯一新工具`)

  const { saved, skipped } = await saveTools(uniqueTools)
  console.log(`\n✨ === 抓取完成 ===`)
  console.log(`🔥 热门新增: ${hotSaved}/${hotNew.length}`)
  console.log(`📦 近期新增: ${saved}/${uniqueTools.length}`)
  console.log(`⏭️  跳过(已存在): ${skipped}`)

  // 如果有新工具，自动翻译英文简介
  const totalNew = hotSaved + saved
  if (totalNew > 0) {
    console.log(`\n🌐 检测到 ${totalNew} 个新工具，启动翻译...`)
    try {
      execSync('npx tsx scripts/batch-translate.ts', {
        cwd: process.cwd(),
        encoding: 'utf-8',
        timeout: 600000,
        stdio: 'inherit', // 直接把日志透传，避免 pipe 缓冲导致看起来"卡住"
        maxBuffer: 10 * 1024 * 1024,
      })
    } catch (err) {
      console.error('⚠️ 翻译过程出错（不影响已保存的工具）:', err instanceof Error ? err.message : err)
    }
  }

  // 补全 star 数、通知搜索引擎：只在本轮真有新增工具时才做
  // （之前无论有无新增都跑一遍，IndexNow 每次提交 200 条 URL 白打 60~90s）
  if (totalNew > 0) {
    console.log('\n⭐ 检查并补全 GitHub star 数...')
    try {
      execSync('npx tsx scripts/backfill-stars.ts', {
        cwd: process.cwd(),
        encoding: 'utf-8',
        timeout: 120000,
      })
    } catch (err) {
      console.error('⚠️ 补 star 过程出错:', err instanceof Error ? err.message : err)
    }

    // 通知搜索引擎内容已更新
    console.log('\n🔔 通知 IndexNow 搜索引擎内容已更新...')
    try {
      execSync('npx tsx scripts/submit-indexnow.ts', {
        cwd: process.cwd(),
        encoding: 'utf-8',
        // 原 60s 不够：npx 启动(~4s) + 本机到 Supabase 建连(15s) + 200 条 URL
        // 分 40 批流式提交、每批间隔 500ms(20s+) + 40 次 HTTP 往返，实测 60~90s，
        // 必然撞 ETIMEDOUT。给足余量，同时覆盖脚本内的 DB 重试。
        timeout: 180000,
      })
      console.log('✅ IndexNow 提交完成')
    } catch (err) {
      console.log('⚠️ IndexNow 提交失败（不影响已保存的工具）:', err instanceof Error ? err.message : err)
    }
  } else {
    console.log('\nℹ️ 本轮无新增工具，跳过翻译 / 补星 / IndexNow')
  }

  await prisma.$disconnect()
}

main().catch(async (e) => {
  console.error(e)
  await prisma.$disconnect().catch(() => {})
  process.exit(1)
})
