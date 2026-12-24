// 工具链接校验（前后端共用）：官网与 GitHub 项目地址必须是各自对应的地址，禁止混填/重复

const GITHUB_RESERVED_FIRST_SEGMENTS = new Set([
  'features', 'enterprise', 'enterprises', 'team', 'pricing', 'about', 'contact',
  'security', 'customers', 'customer-stories', 'readme', 'marketplace', 'topics',
  'trending', 'collections', 'events', 'sponsors', 'explore', 'login', 'join',
  'signup', 'settings', 'notifications', 'pulls', 'issues', 'codespaces', 'mobile',
  'apps', 'search', 'orgs', 'users', 'new', 'organizations', 'account', 'site',
  'resources', 'solutions', 'education', 'nonprofit', 'open-source', 'why-github',
  'git-guides',
])

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url
  } catch {
    return null
  }
}

export function isHttpUrl(value: string): boolean {
  return parseHttpUrl(value) !== null
}

// 是否 github.com 域名（含子域名，如 www.github.com / gist.github.com）
export function isGithubHostUrl(value: string): boolean {
  const url = parseHttpUrl(value)
  if (!url) return false
  const host = url.hostname.toLowerCase()
  return host === 'github.com' || host.endsWith('.github.com')
}

// 是否是 github.com 上的项目地址（要求含 用户名/仓库，例如 https://github.com/owner/repo）
export function isGithubProjectUrl(value: string): boolean {
  const url = parseHttpUrl(value)
  if (!url) return false
  const host = url.hostname.toLowerCase()
  if (host !== 'github.com' && host !== 'www.github.com') return false

  const segments = url.pathname.split('/').filter(Boolean)
  if (segments.length < 2) return false

  const owner = segments[0]
  const repo = segments[1]
  if (GITHUB_RESERVED_FIRST_SEGMENTS.has(owner.toLowerCase())) return false
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(owner)) return false
  if (!/^[A-Za-z0-9._-]+$/.test(repo) || repo === '.' || repo === '..') return false
  return true
}

// 归一化后用于判断官网与 GitHub 是否指向同一地址（忽略 http/https、www.、大小写、末尾斜杠）
export function normalizeLinkForCompare(value: string): string {
  const url = parseHttpUrl(value)
  if (!url) return value.trim().toLowerCase()
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const path = url.pathname.replace(/\/+$/, '').toLowerCase()
  return `${host}${path}`
}

// 官网链接校验：必须是 http(s) 网址，且不能是 github.com 地址（GitHub 项目地址应填在 GitHub 栏）
export function validateToolWebsite(value: string): string | null {
  const website = (value || '').trim()
  if (!website) return '官网链接不能为空'
  if (website.length > 500 || !isHttpUrl(website)) {
    return '官网链接格式不对，需以 http:// 或 https:// 开头'
  }
  if (isGithubHostUrl(website)) {
    return '官网链接不能填写 github.com 地址，GitHub 项目地址请填在 GitHub 链接栏'
  }
  return null
}

// GitHub 链接校验：必须是 github.com 上的项目地址
export function validateToolGithub(value: string, required = true): string | null {
  const github = (value || '').trim()
  if (!github) return required ? 'GitHub 链接不能为空' : null
  if (github.length > 500 || !isGithubProjectUrl(github)) {
    return 'GitHub 链接需填写 github.com 上的项目地址，例如 https://github.com/用户名/仓库'
  }
  return null
}

// 官网 + GitHub 组合校验（含防重复）
export function validateToolLinks(website: string, github: string, options: { requireGithub?: boolean } = {}): string | null {
  const siteError = validateToolWebsite(website)
  if (siteError) return siteError

  const githubError = validateToolGithub(github, options.requireGithub ?? true)
  if (githubError) return githubError

  const site = (website || '').trim()
  const gh = (github || '').trim()
  if (site && gh && normalizeLinkForCompare(site) === normalizeLinkForCompare(gh)) {
    return '官网链接和 GitHub 链接不能相同'
  }
  return null
}
