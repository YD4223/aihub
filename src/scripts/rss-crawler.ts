/**
 * AI 资讯 RSS 抓取
 * - 12 个源，3 个源并发抓（原先 12 个源串行，最慢等全部跑完）
 * - 去重：slug + 原文链接（去 utm 等追踪参数）双口径，启动时一次性预载，
 *   不再逐条 findUnique 打远程库（120 条 → 1 次查询）
 * - 英文源：标题与摘要并行翻译（原来是串行两次请求）
 * - 过期资讯由 clean-old-news.ts 负责清理（30 天滚动）
 */
import './load-env'
import { PrismaClient } from '@prisma/client'
import Parser from 'rss-parser'
import slugify from 'slugify'
import { translateToChinese } from '@/lib/translate'

const prisma = new PrismaClient()
const rssParser = new Parser({
  timeout: 30000,
  headers: {
    'User-Agent': 'AI-Hub-RSS-Crawler/1.0'
  }
})

type RssSource = {
  name: string
  url: string
  language: 'zh' | 'en'
  category: string
  /** Hacker News 这类泛科技源：只收标题/摘要命中 AI 关键词的条目，避免通用创业新闻混进来 */
  aiOnly?: boolean
}

// AI 资讯 RSS 源列表（精选有实质内容的源）
const rssSources: RssSource[] = [
  // === 中文源 ===
  {
    name: '量子位',
    url: 'https://www.qbitai.com/rss',
    language: 'zh',
    category: 'AI新闻'
  },
  // === 英文源（自动翻译）===
  {
    name: 'MarkTechPost',
    url: 'https://www.marktechpost.com/feed/',
    language: 'en',
    category: 'AI新闻'
  },
  {
    name: 'TechCrunch AI',
    url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    language: 'en',
    category: 'AI新闻'
  },
  {
    name: 'Ars Technica AI',
    url: 'https://arstechnica.com/tag/artificial-intelligence/feed/',
    language: 'en',
    category: '科技新闻'
  },
  {
    name: 'The Verge AI',
    url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    language: 'en',
    category: '科技新闻'
  },
  {
    name: 'OpenAI Blog',
    url: 'https://openai.com/news/rss.xml',
    language: 'en',
    category: '技术博客'
  },
  {
    name: 'Google AI Blog',
    url: 'https://blog.google/technology/ai/rss/',
    language: 'en',
    category: '技术博客'
  },
  {
    name: 'Hacker News',
    url: 'https://news.ycombinator.com/rss',
    language: 'en',
    category: '科技新闻',
    aiOnly: true
  },
  {
    name: 'Product Hunt',
    url: 'https://www.producthunt.com/feed',
    language: 'en',
    category: '产品动态',
    aiOnly: true
  },
  {
    name: 'The Gradient',
    url: 'https://thegradient.pub/rss/',
    language: 'en',
    category: '深度分析'
  },
  {
    name: 'Ahead of AI',
    url: 'https://magazine.sebastianraschka.com/feed',
    language: 'en',
    category: '技术博客'
  },
  {
    name: 'Last Week in AI',
    url: 'https://lastweekin.ai/feed',
    language: 'en',
    category: 'AI新闻'
  },
]

const AI_KEYWORDS = /\b(ai|a\.i\.|llm|llms|gpt|chatgpt|openai|anthropic|claude|gemini|deepseek|llama|mistral|qwen|grok|transformer|diffusion|machine[- ]learning|deep[- ]learning|neural|agent|agents|agentic|rag|copilot|inference|nvidia|multimodal|tokenizer|vibe[- ]coding)\b|人工智能|大模型|智能体/i

const DAYS_BACK = 7
const ITEMS_PER_SOURCE = 10
const CONCURRENCY = 3
// --dry-run：只跑抓取/去重/翻译判断，不写库（先用它确认这次会进什么内容）
const DRY_RUN = process.argv.includes('--dry-run')

// 本轮已存在/已占用的 key，防止并发源之间重复插入
const seenSlugs = new Set<string>()
const seenLinks = new Set<string>()

const hasChinese = (s: string | null | undefined) => !!s && /[\u4e00-\u9fff]/.test(s)

// 链接归一化：去 hash、去追踪参数、去尾斜杠、转小写
function normLink(u?: string | null): string {
  if (!u) return ''
  try {
    const url = new URL(u.trim())
    url.hash = ''
    for (const key of Array.from(url.searchParams.keys())) {
      if (/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|ref$|spm$)/i.test(key)) url.searchParams.delete(key)
    }
    return `${url.host}${url.pathname.replace(/\/+$/, '')}${url.search}`.toLowerCase()
  } catch {
    return u.trim().replace(/\/+$/, '').toLowerCase()
  }
}

// 生成唯一 slug
function generateSlug(title: string, date: Date): string {
  const dateStr = date.toISOString().split('T')[0].replace(/-/g, '')
  const titleSlug = slugify(title.slice(0, 50), { lower: true, strict: true })
  return `${dateStr}-${titleSlug}`
}

// 清理 HTML 标签（先删除代码块内容，再去标签）
function stripHtml(html: string): string {
  return html
    // 先删除代码块整体（包含内容）
    .replace(/<pre[^>]*>[\s\S]*?<\/pre>/gi, '')
    .replace(/<code[^>]*>[\s\S]*?<\/code>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    // 段落/换行转空格
    .replace(/<\/?(p|br|li|h[1-6]|div|blockquote)[^>]*>/gi, ' ')
    // 去掉所有剩余标签
    .replace(/<[^>]*>/g, '')
    // 处理 HTML 实体
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#\d+;/g, '')
    // 清理多余空白
    .replace(/\s+/g, ' ')
    .trim()
}

// 生成摘要
function generateSummary(content: string, maxLength: number = 150): string {
  const text = stripHtml(content)
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength).replace(/\s+\S*$/, '') + '...'
}

// 抓取单个 RSS 源，返回本轮新增条数
async function fetchRSS(source: RssSource): Promise<number> {
  console.log(`📡 正在抓取: ${source.name}...`)

  try {
    const feed = await rssParser.parseURL(source.url)
    let imported = 0
    let skipped = 0

    // 只取最近 7 天的文章，最多 10 篇
    const cutoff = new Date(Date.now() - DAYS_BACK * 24 * 60 * 60 * 1000)
    const recentItems = (feed.items || [])
      .filter(item => {
        const pubDate = item.pubDate ? new Date(item.pubDate) : new Date()
        return pubDate >= cutoff
      })
      .slice(0, ITEMS_PER_SOURCE)

    for (const item of recentItems) {
      try {
        const title = item.title?.trim() || ''
        const link = item.link || ''
        if (!title || !link) {
          skipped++
          continue
        }

        // 泛科技/产品源：只留 AI 相关条目
        if (source.aiOnly && !AI_KEYWORDS.test(`${title} ${item.contentSnippet || item.summary || ''}`.slice(0, 400))) {
          skipped++
          continue
        }

        const pubDate = item.pubDate ? new Date(item.pubDate) : new Date()
        const slug = generateSlug(title, pubDate)
        const linkKey = normLink(link)
        if (seenSlugs.has(slug) || (linkKey && seenLinks.has(linkKey))) {
          skipped++
          continue
        }
        // 先占位再 await：同一轮内两个源（或同源两篇）不会撞同一个 slug/link
        seenSlugs.add(slug)
        if (linkKey) seenLinks.add(linkKey)

        // 优先取完整 HTML 内容，再取纯文本内容
        const rawContent = item['content:encoded'] || item.content || item.summary || ''
        const plainContent = item.contentSnippet || item.summary || ''

        // 摘要取较长版本（优先用 content:encoded 的纯文本，最长 800 字）
        const summary = generateSummary(rawContent || plainContent, 800)

        // 英文内容生成中文翻译（标题+摘要）：只有确实需要翻译的字段才调接口，两个请求并行
        let titleZh: string | null = null
        let summaryZh: string | null = null
        if (source.language === 'en') {
          const needTitle = !hasChinese(title)
          const needSummary = !!summary && !hasChinese(summary)
          if (needTitle || needSummary) {
            if (DRY_RUN) {
              console.log(`   [dry-run] 将翻译: ${title.slice(0, 40)}...`)
            } else {
              console.log(`   🔄 翻译: ${title.slice(0, 30)}...`)
              const [t, s] = await Promise.all([
                needTitle ? translateToChinese(title) : Promise.resolve(title),
                needSummary ? translateToChinese(summary) : Promise.resolve(summary),
              ])
              titleZh = t || null
              summaryZh = s || null
            }
          } else {
            // 原文本身已是中文（部分英文源会转载中文稿）时不再重复翻译
            titleZh = title
            summaryZh = summary || null
          }
        }

        // 原文内容存纯文本版本，展示用 summary 和 summaryZh
        const cleanContent = stripHtml(rawContent || plainContent) || title

        if (DRY_RUN) {
          console.log(`   [dry-run] 将导入: ${title.slice(0, 60)}`)
        } else {
          await prisma.news.create({
            data: {
              title,
              titleZh,
              slug,
              summary,
              summaryZh,
              content: cleanContent.length > 100 ? cleanContent.slice(0, 2000) : cleanContent,
              sourceName: source.name,
              sourceUrl: link,
              publishedAt: pubDate,
              isAutoCrawled: true,
              viewCount: 0
            }
          })
        }

        imported++
      } catch (error) {
        skipped++
        console.log(`   ⚠️ 单条失败已跳过: ${(error as Error).message}`)
      }
    }

    console.log(`   ✅ ${source.name} 导入: ${imported}, ⏭️ 跳过: ${skipped}`)
    return imported
  } catch (error) {
    console.error(`   ❌ ${source.name} 抓取失败:`, (error as Error).message)
    return 0
  }
}

// 主函数
async function main() {
  console.log('🚀 开始抓取 AI 资讯 RSS...\n')
  console.log(`📅 时间: ${new Date().toLocaleString('zh-CN')}`)
  console.log(`📊 共 ${rssSources.length} 个 RSS 源（并发 ${CONCURRENCY}）\n`)

  // 预载已有 slug 与原文链接：一次查询完成全部去重准备
  const existing = await prisma.news.findMany({
    select: { slug: true, sourceUrl: true },
  })
  for (const row of existing) {
    seenSlugs.add(row.slug)
    const key = normLink(row.sourceUrl)
    if (key) seenLinks.add(key)
  }
  console.log(`📚 已有资讯 ${existing.length} 条（按 slug + 原文链接去重）\n`)

  let totalImported = 0
  let finished = 0
  const queue = [...rssSources]
  const worker = async () => {
    while (queue.length > 0) {
      const source = queue.shift()!
      const count = await fetchRSS(source)
      totalImported += count
      finished++
      console.log(`   [${finished}/${rssSources.length}] 完成: ${source.name}\n`)
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker()))

  // 统计
  const totalNews = await prisma.news.count()
  const autoCrawled = await prisma.news.count({
    where: { isAutoCrawled: true }
  })

  console.log('📊 抓取完成:')
  console.log(`   本次新增: ${totalImported} 篇文章`)
  console.log(`   资讯总数: ${totalNews} 篇`)
  console.log(`   自动抓取: ${autoCrawled} 篇`)

  await prisma.$disconnect()
}

main().catch(async (e) => {
  console.error(e)
  await prisma.$disconnect()
  process.exit(1)
})
