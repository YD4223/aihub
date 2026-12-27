import { readFileSync } from 'fs'
import { resolve } from 'path'
import https from 'https'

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

function githubGraphQL(query: string, variables: Record<string, string>): Promise<any> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ query, variables })
    const req = https.request('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AI-Hub-Crawler/1.0',
      },
      timeout: 30000,
    }, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try {
          resolve(JSON.parse(data))
        } catch {
          // 带状态码和响应片段，否则网络截断时只剩一句无信息量的 "JSON parse error"
          reject(new Error(`JSON parse error (HTTP ${res.statusCode}, ${data.length} bytes): ${data.slice(0, 120)}`))
        }
      })
    })
    req.on('error', reject)
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')) })
    req.write(body)
    req.end()
  })
}

// Multi-keyword search queries covering different AI domains
const QUERIES = [
  'AI OR artificial-intelligence OR machine-learning created:>',
  'llm OR large-language-model OR chatgpt OR gpt-4 created:>',
  'ai-agent OR autonomous-agent OR langchain created:>',
  'stable-diffusion OR text-to-image OR text-to-video created:>',
  'copilot OR code-assist OR rag OR embedding created:>',
]

// 热门项目查询（无时间限制，按 stars 排序，找高星项目）
const HOT_QUERIES = [
  'topic:ai sort:stars-desc',
  'topic:machine-learning sort:stars-desc',
  'topic:deep-learning sort:stars-desc',
  'topic:llm sort:stars-desc',
  'topic:computer-vision sort:stars-desc',
  'topic:nlp sort:stars-desc',
  'topic:data-science sort:stars-desc',
  'topic:chatbot sort:stars-desc',
  'topic:neural-network sort:stars-desc',
]
const HOT_PER_PAGE = 30  // 热门搜索每批少取一些，避免重复
const DAYS = 90
const PER_PAGE = 100

// forkCount / watchers / diskUsage 是判定刷星农场的核心依据：
// 真项目涨到 100★ 必然有人 fork、有人 watch，代码也不会只有几十 KB。
// 三个都是标量/单层 connection，开销可控。
// 不要在这里加 owner 的 followers/repositories —— 那要对每个 repo 展开 owner
// 子查询，实测直接把 search 撞上 "Resource limits for this query exceeded"（第 2/5 组失败）。
const GQL_FIELDS = "name description url homepageUrl createdAt stargazerCount forkCount diskUsage watchers{totalCount} licenseInfo{spdxId} primaryLanguage{name} repositoryTopics(first:5){nodes{topic{name}}} owner{login}"
const GQL_QUERY = "query($searchQuery:String!){search(query:$searchQuery,type:REPOSITORY,first:" + PER_PAGE + "){nodes{...on Repository{" + GQL_FIELDS + "}}}}"

interface GitHubTool {
  name: string
  description: string
  githubUrl: string
  websiteUrl: string
  stars: number
  /** 用于识别刷星农场：真项目 stars>=100 时 forks/watchers 不可能同时为 0 */
  forks?: number
  watchers?: number
  /** 仓库体量（KB）。刷星农场的代码只有几十到几百 KB，却挂着几百颗星 */
  sizeKB?: number
  /** SPDX 许可证 ID。农场多为 NONE / NOASSERTION（批量生成不会选协议） */
  license?: string
  /** 主语言。盗版/农场页面常以 HTML 伪装（营销页而非代码） */
  language?: string
  publishedAt: string
  source: string
  sourceUrl: string
  tags: string
  isOpenSource: boolean
}

function pickRepoMeta(repo: any) {
  return {
    forks: repo.forkCount ?? 0,
    watchers: repo.watchers?.totalCount ?? 0,
    sizeKB: repo.diskUsage ?? 0,
    license: repo.licenseInfo?.spdxId ?? 'NONE',
    language: repo.primaryLanguage?.name ?? '',
  }
}

async function searchGitHubTools(): Promise<GitHubTool[]> {
  const allTools: GitHubTool[] = []
  const seen = new Set<string>()
  const ago = new Date(Date.now() - DAYS * 86400000).toISOString()

  // 本机到 GitHub 偶有连接截断，单次失败会静默丢掉整组 100 个候选，故重试 3 次
  const gqlWithRetry = async (searchQuery: string) => {
    let lastErr: any
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await githubGraphQL(GQL_QUERY, { searchQuery })
      } catch (e: any) {
        lastErr = e
        if (attempt < 3) {
          const wait = attempt * 3000
          console.log(`  ⚠️ 请求失败（${String(e.message).slice(0, 80)}），${wait / 1000}s 后重试`)
          await new Promise(r => setTimeout(r, wait))
        }
      }
    }
    throw lastErr
  }

  for (let i = 0; i < QUERIES.length; i++) {
    // forks:>2 stars:>5 archived:false：近期窗口被克隆农场/冒名仓库占满（77 条候选全被上层过滤器拦掉），
    // 真项目在 90 天内涨到 5★ 以上必然带真实 fork，农场是 0 fork 批量刷星，在搜索层就挡掉以减少无效候选
    const q = `${QUERIES[i]}${ago} forks:>2 stars:>5 archived:false sort:stars-desc`
    console.log(`GitHub ${i+1}/${QUERIES.length}: "${q.slice(0,60)}..."`)
    if (i > 0) await new Promise(r => setTimeout(r, 2000))

    try {
      const result = await gqlWithRetry(q)
      if (result.errors) {
        console.log(`  Error: ${result.errors[0]?.message}`)
        continue
      }
      if (!result.data?.search) {
        // 例如 Token 失效：{"message":"Bad credentials", ...}（无 data 也无 errors）
        console.log(`  ⚠️ GitHub 响应异常（可能 Token 失效）: ${result.message || JSON.stringify(result).slice(0, 200)}`)
        continue
      }
      const repos = result.data.search.nodes || []
      let newCount = 0
      for (const repo of repos) {
        if (!repo.name) continue
        const days = repo.createdAt ? Math.floor((Date.now() - new Date(repo.createdAt).getTime()) / 86400000) : 999
        if (days > DAYS) continue
        const slug = `${repo.owner?.login || 'u'}/${repo.name}`
        if (seen.has(slug)) continue
        seen.add(slug)
        const topics = repo.repositoryTopics?.nodes?.map((t: any) => t.topic?.name).filter(Boolean) || []
        const tags = topics.length > 0 ? topics.slice(0, 3).join(',') : 'AI'
        allTools.push({
          name: repo.name,
          description: repo.description || '',
          githubUrl: repo.url,
          websiteUrl: repo.homepageUrl || '',
          stars: repo.stargazerCount || 0,
          ...pickRepoMeta(repo),
          publishedAt: repo.createdAt,
          source: `github-${i}`,
          sourceUrl: repo.url,
          tags,
          // 完整 topic 列表给过滤器用（tags 只保留前 3 个做展示，会漏掉盗版的营销后缀）
          topicsAll: topics.join(','),
          isOpenSource: true,
        })
        newCount++
      }
      console.log(`  ${repos.length} fetched, ${newCount} new`)
    } catch (e: any) {
      console.log(`  Error: ${e.message}`)
    }
  }

  console.log(`GitHub total: ${allTools.length} tools, ${seen.size} unique repos`)
  return allTools
}

/**
 * 搜索热门 AI 项目（无时间限制，按 stars 排序）
 * 用于补全网站缺失的热门工具
 */
async function searchPopularGitHubTools(): Promise<GitHubTool[]> {
  const allTools: GitHubTool[] = []
  const seen = new Set<string>()

  const GQL_HOT = "query($searchQuery:String!){search(query:$searchQuery,type:REPOSITORY,first:" + HOT_PER_PAGE + "){nodes{...on Repository{" + GQL_FIELDS + "}}}}"

  for (let i = 0; i < HOT_QUERIES.length; i++) {
    const q = HOT_QUERIES[i]
    console.log(`🔥 热门 ${i+1}/${HOT_QUERIES.length}: "${q}"`)
    if (i > 0) await new Promise(r => setTimeout(r, 2000))

    try {
      const result = await githubGraphQL(GQL_HOT, { searchQuery: q })
      if (result.errors) {
        console.log(`  Error: ${result.errors[0]?.message}`)
        continue
      }
      if (!result.data?.search) {
        // 例如 Token 失效：{"message":"Bad credentials", ...}
        console.log(`  ⚠️ GitHub 响应异常（可能 Token 失效）: ${result.message || JSON.stringify(result).slice(0, 200)}`)
        continue
      }
      const repos = result.data.search.nodes || []
      let newCount = 0
      for (const repo of repos) {
        if (!repo.name) continue
        const slug = `${repo.owner?.login || 'u'}/${repo.name}`
        if (seen.has(slug)) continue
        seen.add(slug)
        const topics = repo.repositoryTopics?.nodes?.map((t: any) => t.topic?.name).filter(Boolean) || []
        const tags = topics.length > 0 ? topics.slice(0, 3).join(',') : 'AI'
        allTools.push({
          name: repo.name,
          description: repo.description || '',
          githubUrl: repo.url,
          websiteUrl: repo.homepageUrl || '',
          stars: repo.stargazerCount || 0,
          ...pickRepoMeta(repo),
          publishedAt: repo.createdAt,
          source: `hot-${i}`,
          sourceUrl: repo.url,
          tags,
          topicsAll: topics.join(','),
          isOpenSource: true,
        })
        newCount++
      }
      console.log(`  ${repos.length} fetched, ${newCount} new`)
    } catch (e: any) {
      console.log(`  Error: ${e.message}`)
    }
  }

  // 按 stars 降序排列
  allTools.sort((a, b) => b.stars - a.stars)
  console.log(`🔥 热门项目总计: ${allTools.length} 个`)
  return allTools
}

export { searchGitHubTools, searchPopularGitHubTools, type GitHubTool }

// Standalone run: node github-search.ts [--hot]
const isHot = process.argv.includes('--hot')
const fn = isHot ? searchPopularGitHubTools : searchGitHubTools
if (!process.env.GITHUB_TOKEN) {
  console.error('⚠️ 缺少 GITHUB_TOKEN，跳过 GitHub 搜索')
  console.log(`__GITHUB_RESULTS__=${JSON.stringify([])}=__END__`)
  process.exit(0)
}
fn().then(t => console.log(`__GITHUB_RESULTS__=${JSON.stringify(t)}=__END__`)).catch(console.error)
