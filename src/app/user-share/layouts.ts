// 用户分享页布局视图（服务端与客户端共用）
export type LayoutKey = 'list' | 'grid2' | 'grid3' | 'grid4' | 'horizontal'

export const LAYOUT_KEYS: LayoutKey[] = ['list', 'grid2', 'grid3', 'grid4', 'horizontal']

export const LAYOUT_LABELS: Record<LayoutKey, string> = {
  list: '单列',
  grid2: '双列',
  grid3: '三列',
  grid4: '四列',
  horizontal: '横向翻阅',
}

/** 用户选择的布局写入的 cookie 名（自动记住，无需手动设置） */
export const LAYOUT_COOKIE = 'share_layout'

export const LAYOUT_CHANGE_EVENT = 'share-layout-change'

export function parseLayout(value?: string | null): LayoutKey | null {
  if (!value) return null
  return (LAYOUT_KEYS as string[]).includes(value) ? (value as LayoutKey) : null
}

/** 客户端：保存布局到 cookie 并通知列表组件切换（不刷新页面） */
export function applyLayout(key: LayoutKey) {
  try {
    document.cookie = `${LAYOUT_COOKIE}=${key}; path=/; max-age=31536000; samesite=lax`
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent(LAYOUT_CHANGE_EVENT, { detail: key }))
  } catch {}
}
