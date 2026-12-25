// 用户分享页排序选项（服务端与客户端共用）
export type SortKey = 'latest' | 'hot' | 'likes' | 'comments' | 'views'

export const SORT_KEYS: SortKey[] = ['latest', 'hot', 'likes', 'comments', 'views']

export const SORT_LABELS: Record<SortKey, string> = {
  latest: '最新',
  hot: '热门',
  likes: '最多赞',
  comments: '最多评论',
  views: '最多浏览',
}

/** 把 URL / cookie 里各种写法归一化成排序 key（兼容旧链接 sort=mostLiked） */
export function parseSort(value?: string | null): SortKey | null {
  if (!value) return null
  switch (value) {
    case 'latest':
      return 'latest'
    case 'hot':
      return 'hot'
    case 'likes':
    case 'mostLiked':
      return 'likes'
    case 'comments':
    case 'mostComments':
      return 'comments'
    case 'views':
    case 'mostViewed':
      return 'views'
    default:
      return null
  }
}

/** 用户把某个排序「设为默认」时写入的 cookie 名 */
export const SORT_PREF_COOKIE = 'share_sort'
