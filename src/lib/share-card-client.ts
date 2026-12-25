/**
 * 分享卡片客户端请求合批 / 共享缓存
 *
 * 背景：分享列表一屏 24 张卡片，原先每张卡片各自请求
 * 收藏列表、点赞列表、点赞数、成就数、浏览上报，一次访问 ≈ 120 次函数调用，
 * 很快把 Vercel 免费层的 CPU 额度烧光。
 * 这里把「同一个用户的相同请求」合并为一个，浏览上报按批合并为一次 POST。
 * 仅在客户端组件中使用。
 */

const DEFAULT_TTL = 30_000 // 30 秒内同一请求只发一次

type CacheEntry = { at: number; data: any }

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<any>>()

function sharedFetch(key: string, url: string, ttl = DEFAULT_TTL): Promise<any> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.data)

  const pending = inflight.get(key)
  if (pending) return pending

  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      cache.set(key, { at: Date.now(), data })
      return data
    })
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, promise)
  return promise
}

/** 当前用户点赞过的工具/分享列表（整页共用一份） */
export function getUserLikedTools(userId: number | string) {
  return sharedFetch(`likes:${userId}`, `/api/user/likes?userId=${encodeURIComponent(String(userId))}`)
}

/** 当前用户收藏的分享列表（整页共用一份） */
export function getUserFavoriteShares(userId: number | string) {
  return sharedFetch(`favs:${userId}`, `/api/user/favorite-shares?userId=${encodeURIComponent(String(userId))}`)
}

// ---------- 成就数量：同一时间窗内多个作者合并为一次批量请求 ----------

const achQueue = new Map<number, Array<(n: number) => void>>()
let achTimer: ReturnType<typeof setTimeout> | null = null

function flushAchievements() {
  achTimer = null
  const ids = Array.from(achQueue.keys())
  const waiting = new Map(achQueue)
  achQueue.clear()
  if (ids.length === 0) return

  fetch(`/api/user/achievements?ids=${ids.join(',')}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      ids.forEach((id) => {
        const n = Number(data?.counts?.[String(id)] ?? 0)
        cache.set(`ach:${id}`, { at: Date.now(), data: n })
        ;(waiting.get(id) || []).forEach((fn) => fn(n))
      })
    })
    .catch(() => {
      ids.forEach((id) => (waiting.get(id) || []).forEach((fn) => fn(0)))
    })
}

/** 某个作者的成就数量（整页共享缓存，且同一时间窗内不同作者合并成一次批量请求） */
export function getUserAchievementCount(userId: number | string): Promise<number> {
  const uid = Number(userId)
  if (!Number.isFinite(uid) || uid <= 0) return Promise.resolve(0)

  const hit = cache.get(`ach:${uid}`)
  if (hit && Date.now() - hit.at < DEFAULT_TTL) return Promise.resolve(Number(hit.data || 0))

  return new Promise<number>((resolve) => {
    const list = achQueue.get(uid)
    if (list) list.push(resolve)
    else achQueue.set(uid, [resolve])
    if (!achTimer) achTimer = setTimeout(flushAchievements, 40)
  })
}

/** 用户刚点了赞/收藏后清掉对应缓存，翻页新卡片能拿到最新状态 */
export function invalidateUserStatusCache(userId: number | string) {
  cache.delete(`likes:${userId}`)
  cache.delete(`favs:${userId}`)
}

// ---------- 浏览上报：多张卡片合并为一次 POST ----------

const pendingViews = new Set<number>()
let viewTimer: ReturnType<typeof setTimeout> | null = null

function flushViews() {
  viewTimer = null
  const ids = Array.from(pendingViews)
  pendingViews.clear()
  if (ids.length === 0) return
  try {
    fetch('/api/views', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: ids.map((id) => ({ targetType: 'share', targetId: id })) }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // 静默失败，不影响用户
  }
}

/** 记录一张分享卡片的浏览（350ms 内的多张卡片会合并成一次请求） */
export function queueShareView(shareId: number) {
  if (!shareId || Number.isNaN(Number(shareId))) return
  pendingViews.add(Number(shareId))
  if (viewTimer) return
  viewTimer = setTimeout(flushViews, 350)
}
