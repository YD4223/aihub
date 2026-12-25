'use client'

import Link from 'next/link'
import { Search, Menu, X, Zap, Plus, User, Bell, BrainCircuit, Sun, Moon, ChevronDown, Globe, Lock, Check } from 'lucide-react'
import { useState, useEffect, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import { WEB_SEARCH_MIN_LEVEL, getLevelConfig, getLevelByExp } from '@/lib/level'

const ExternalSearch = dynamic(() => import('@/components/ExternalSearch'), { ssr: false })
import { useRouter, usePathname } from 'next/navigation'
import Avatar from '@/components/Avatar'

interface UserData {
  id: number
  username: string
  email: string
  avatarUrl?: string | null
  role?: string
  level?: number
  exp?: number
}

// 赛博朋克风格主题切换按钮 - 小巧精致版
function ThemeToggle() {
  const [isDark, setIsDark] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const savedTheme = localStorage.getItem('theme')
    if (savedTheme) {
      setIsDark(savedTheme === 'dark')
    }
  }, [])

  const toggleTheme = () => {
    const newTheme = !isDark
    setIsDark(newTheme)
    localStorage.setItem('theme', newTheme ? 'dark' : 'light')
    if (newTheme) {
      document.documentElement.classList.remove('light-mode')
    } else {
      document.documentElement.classList.add('light-mode')
    }
  }

  if (!mounted) {
    return (
      <div className="w-7 h-7 bg-cyber-card border border-cyber-border/50" 
        style={{ clipPath: 'polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)' }} 
      />
    )
  }

  return (
    <button
      onClick={toggleTheme}
      className="relative group w-7 h-7 flex items-center justify-center overflow-hidden transition-all duration-300 hover:scale-105"
      style={{
        clipPath: 'polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)'
      }}
      aria-label={isDark ? '切换到白昼模式' : '切换到黑夜模式'}
    >
      {/* 背景层 */}
      <span className={`absolute inset-0 transition-all duration-300 ${
        isDark 
          ? 'bg-cyber-card group-hover:bg-cyber-muted' 
          : 'bg-neon-cyan/10 group-hover:bg-neon-cyan/20'
      }`} />
      
      {/* 边框 */}
      <span className={`absolute inset-0 transition-all duration-300 ${
        isDark 
          ? 'shadow-[inset_0_0_0_1px_rgba(0,212,255,0.4)] group-hover:shadow-[inset_0_0_0_1px_rgba(0,212,255,0.7),0_0_8px_rgba(0,212,255,0.3)]' 
          : 'shadow-[inset_0_0_0_1px_rgba(0,212,170,0.5)] group-hover:shadow-[inset_0_0_0_1px_rgba(0,212,170,0.8),0_0_8px_rgba(0,212,170,0.4)]'
      }`} />
      
      {/* 小角落装饰 */}
      <span className={`absolute top-0 left-0 w-1.5 h-1.5 border-t border-l transition-colors duration-300 ${
        isDark ? 'border-neon-cyan/60' : 'border-neon-green/60'
      }`} />
      <span className={`absolute top-0 right-0 w-1.5 h-1.5 border-t border-r transition-colors duration-300 ${
        isDark ? 'border-neon-cyan/60' : 'border-neon-green/60'
      }`} />
      <span className={`absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r transition-colors duration-300 ${
        isDark ? 'border-neon-cyan/60' : 'border-neon-green/60'
      }`} />
      <span className={`absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l transition-colors duration-300 ${
        isDark ? 'border-neon-cyan/60' : 'border-neon-green/60'
      }`} />
      
      {/* 图标切换动画 */}
      <div className="relative w-3.5 h-3.5">
        {/* 太阳图标 - 白昼模式 */}
        <Sun 
          className={`absolute inset-0 w-3.5 h-3.5 transition-all duration-300 ${
            isDark 
              ? 'opacity-0 rotate-90 scale-50 text-neon-green' 
              : 'opacity-100 rotate-0 scale-100 text-neon-green'
          }`}
          style={{
            filter: isDark ? 'none' : 'drop-shadow(0 0 4px rgba(0,212,170,0.5))'
          }}
        />
        {/* 月亮图标 - 黑夜模式 */}
        <Moon 
          className={`absolute inset-0 w-3.5 h-3.5 transition-all duration-300 ${
            isDark 
              ? 'opacity-100 rotate-0 scale-100 text-neon-cyan' 
              : 'opacity-0 -rotate-90 scale-50 text-neon-cyan'
          }`}
          style={{
            filter: isDark ? 'drop-shadow(0 0 4px rgba(0,212,255,0.5))' : 'none'
          }}
        />
      </div>
    </button>
  )
}

// Glitch Logo Component
function GlitchLogo() {
  return (
    <div className="relative group">
      <div className="flex items-center gap-2">
        <div className="relative">
          <BrainCircuit className="w-8 h-8 text-neon-green" />
          {/* Glitch effect layers */}
          <div className="absolute inset-0 w-8 h-8 text-neon-magenta opacity-0 group-hover:opacity-70 group-hover:translate-x-[2px] transition-all duration-100">
            <BrainCircuit className="w-8 h-8" />
          </div>
          <div className="absolute inset-0 w-8 h-8 text-neon-cyan opacity-0 group-hover:opacity-70 group-hover:-translate-x-[2px] transition-all duration-100">
            <BrainCircuit className="w-8 h-8" />
          </div>
        </div>
        <span className="text-lg xl:text-xl font-orbitron font-black text-cyber-foreground tracking-wider">
          <span className="text-neon-green">AI</span>
          <span className="relative">
            HUB
            <span className="absolute -bottom-1 left-0 w-full h-0.5 bg-gradient-to-r from-neon-green via-neon-cyan to-neon-magenta" />
          </span>
        </span>
      </div>
    </div>
  )
}

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMode, setSearchMode] = useState<'site' | 'web'>('site')
  const [modeMenuOpen, setModeMenuOpen] = useState(false)
  const [showExternal, setShowExternal] = useState(false)
  const [externalQuery, setExternalQuery] = useState('')
  const [user, setUser] = useState<UserData | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2800)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [])

  // 当前等级（以服务端返回的 level/exp 为准）
  const userLevel = user ? Math.max(Number(user.level || 1), getLevelByExp(Number(user.exp || 0))) : 1
  const userExp = Number(user?.exp || 0)
  const canUseWebSearch = !!user && userLevel >= WEB_SEARCH_MIN_LEVEL
  const webSearchRequiredExp = getLevelConfig(WEB_SEARCH_MIN_LEVEL).expRequired

  // 拉取最新等级/经验（签到升级后无需刷新页面即可解锁全网搜索）
  const refreshUserLevel = useCallback(async (): Promise<{ level: number; exp: number } | null> => {
    if (!user?.id) return null
    try {
      const res = await fetch(`/api/user/profile/${user.id}?viewerId=${user.id}`)
      if (!res.ok) return null
      const data = await res.json()
      const u = data?.user
      if (!u) return null
      const exp = Number(u.exp || 0)
      const level = Math.max(Number(u.level || 1), getLevelByExp(exp))
      setUser(prev => {
        if (!prev || prev.id !== user.id) return prev
        const merged = { ...prev, ...u, level, exp }
        try { localStorage.setItem('user', JSON.stringify(merged)) } catch {}
        return merged
      })
      return { level, exp }
    } catch {
      return null
    }
  }, [user?.id])

  // 选择搜索范围：全网搜索需登录且达到 Lv.2
  const selectSearchMode = async (mode: 'site' | 'web') => {
    setModeMenuOpen(false)
    if (mode === 'site') {
      setSearchMode('site')
      return
    }
    if (!user) {
      showToast(`请先登录，并达到 Lv.${WEB_SEARCH_MIN_LEVEL} 后解锁全网搜索`)
      return
    }
    // 先拉取最新等级，避免刚签到/升级后状态未刷新
    const fresh = await refreshUserLevel()
    const level = fresh?.level ?? userLevel
    const exp = fresh?.exp ?? userExp
    if (level < WEB_SEARCH_MIN_LEVEL) {
      const remain = Math.max(0, webSearchRequiredExp - exp)
      showToast(`全网搜索需达到 Lv.${WEB_SEARCH_MIN_LEVEL} 解锁（当前 Lv.${level}，还差 ${remain} 经验）。签到、分享、评论均可获得经验`)
      return
    }
    setSearchMode('web')
  }

  // 获取登录用户信息 + 校验单设备登录
  const doVerifySession = useCallback(() => {
    const savedUser = localStorage.getItem('user')
    if (!savedUser) {
      // bfcache 恢复时 localStorage 已被清空，清除内存中的 state
      setUser(null)
      return
    }
    const sessionToken = localStorage.getItem('sessionToken')
    const parsed = JSON.parse(savedUser)
    setUser(parsed)
    // 老用户没有 sessionToken 的话尝试获取
    const doVerify = (token: string) => {
      fetch(`/api/auth/verify?userId=${parsed.id}&token=${token}`)
        .then(res => res.json())
        .then(data => {
          if (!data?.valid) {
            localStorage.removeItem('user')
            localStorage.removeItem('sessionToken')
            fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
            setUser(null)
            alert('账号已在其他设备登录，已自动登出')
          }
        })
        .catch(() => {})
    }
    if (parsed?.id && sessionToken) {
      doVerify(sessionToken)
    } else if (parsed?.id) {
      // 没有本地 token：靠 cookie 会话续期（服务端需要有效会话，否则视为未登录）
      fetch('/api/auth/refresh-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: parsed.id })
      })
        .then(r => {
          if (!r.ok) {
            // 会话已失效 → 清理本地登录态，避免"看起来已登录但所有操作 401"
            localStorage.removeItem('user')
            localStorage.removeItem('sessionToken')
            setUser(null)
            return null
          }
          return r.json()
        })
        .then(data => {
          // 服务端已续期 httpOnly cookie，本页面保持当前登录态即可
          // 不写入假 token，避免下次加载误判为 token 失效
          if (!data?.success) setUser(null)
        })
        .catch(() => {})
    }

    // 从服务器获取最新用户数据
    fetch(`/api/user/profile/${parsed.id}?viewerId=${parsed.id}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.user) {
          const merged = { ...parsed, ...data.user }
          setUser(merged)
          localStorage.setItem('user', JSON.stringify(merged))
        }
      })
      .catch(() => {})
  }, [])

  // 挂载时立即校验
  useEffect(() => { doVerifySession() }, [doVerifySession])

  // 页面从 bfcache（历史记录）恢复时重新校验
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) doVerifySession()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [doVerifySession])

  // 获取未读通知数
  useEffect(() => {
    if (!user?.id) return
    let lastCheckAt = 0
    const fetchUnread = () => {
      // 页面在后台时不轮询，减少无意义的函数调用
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      lastCheckAt = Date.now()
      fetch(`/api/notifications/unread?userId=${user.id}`)
        .then(r => r.json())
        .then(data => setUnreadCount(data.count || 0))
        .catch(() => {})
    }
    fetchUnread()
    const interval = setInterval(fetchUnread, 300000) // 每 5 分钟轮询（原 60 秒太耗资源）
    // 切回前台时，若已超过一个周期没查则补查一次
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCheckAt > 300000) fetchUnread()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user?.id])

  // 防止滚动穿透
  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isMenuOpen])

  const handleSearch = () => {
    const q = searchQuery.trim()
    if (q) {
      // 未登录不能搜索（站内和全网都需要登录）
      if (!user) {
        showToast('请先登录后再使用搜索功能')
        setIsSearchOpen(false)
        setSearchQuery('')
        setTimeout(() => {
          router.push('/login?redirect=' + encodeURIComponent(pathname))
        }, 1500)
        return
      }
      if (searchMode === 'web') {
        // 二次校验等级（防止登录态/等级过期或前端状态被篡改）
        if (!canUseWebSearch) {
          setSearchMode('site')
          showToast(`全网搜索需达到 Lv.${WEB_SEARCH_MIN_LEVEL} 解锁（当前 Lv.${userLevel}）`)
          return
        }
        setExternalQuery(q)
        setShowExternal(true)
      } else {
        router.push(`/tools?search=${encodeURIComponent(q)}`)
      }
      setIsSearchOpen(false)
      setSearchQuery('')
    }
  }

  // 搜索范围下拉菜单（桌面端 / 移动端共用）
  const renderSearchModeMenu = () => {
    const remainExp = Math.max(0, webSearchRequiredExp - userExp)
    const expProgress = Math.min(100, Math.max(0, Math.round((userExp / webSearchRequiredExp) * 100)))
    return (
      <div
        className="absolute left-0 top-full mt-2.5 w-64 max-w-[calc(100vw-2rem)] z-50 bg-cyber-card border border-cyber-border/80 shadow-[0_18px_48px_rgba(0,0,0,0.7)]"
        onMouseDown={(e) => e.preventDefault()}
      >
        {/* 顶部霓虹细线 */}
        <div className={`h-[2px] w-full ${searchMode === 'web' ? 'bg-gradient-to-r from-neon-cyan via-neon-cyan/60 to-transparent' : 'bg-gradient-to-r from-neon-green via-neon-green/60 to-transparent'}`} />

        {/* 标题 */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <span className="text-[11px] font-mono font-bold tracking-widest text-cyber-foreground/85">搜索范围</span>
          <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-cyber-muted-foreground/50">Search Scope</span>
        </div>

        {/* 选项 */}
        <div className="px-2.5 pb-2.5 space-y-2">
          <button
            type="button"
            onClick={() => selectSearchMode('site')}
            className={`relative w-full flex items-center gap-3 pl-2.5 pr-3 py-2.5 text-left border transition-colors duration-150 ${
              searchMode === 'site'
                ? 'bg-neon-green/10 border-neon-green/40'
                : 'bg-cyber-background/30 border-cyber-border/50 hover:bg-cyber-muted/15 hover:border-cyber-border'
            }`}
          >
            {searchMode === 'site' && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-neon-green" />}
            <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center border ${
              searchMode === 'site'
                ? 'border-neon-green/50 bg-neon-green/10 text-neon-green'
                : 'border-cyber-border/70 bg-cyber-background/60 text-cyber-muted-foreground'
            }`}>
              <Search className="w-4 h-4" />
            </span>
            <span className="flex-1 min-w-0">
              <span className={`block text-[13px] font-mono font-bold leading-none ${searchMode === 'site' ? 'text-neon-green' : 'text-cyber-foreground/85'}`}>站内搜索</span>
              <span className="block text-[11px] font-mono text-cyber-muted-foreground/70 leading-none mt-1.5 truncate">本站工具 / 分享 / 资讯</span>
            </span>
            {searchMode === 'site' && <Check className="w-4 h-4 flex-shrink-0 text-neon-green" />}
          </button>

          <button
            type="button"
            onClick={() => selectSearchMode('web')}
            className={`relative w-full flex items-center gap-3 pl-2.5 pr-3 py-2.5 text-left border transition-colors duration-150 ${
              searchMode === 'web'
                ? 'bg-neon-cyan/10 border-neon-cyan/40'
                : canUseWebSearch
                  ? 'bg-cyber-background/30 border-cyber-border/50 hover:bg-neon-cyan/5 hover:border-neon-cyan/30'
                  : 'bg-cyber-background/30 border-cyber-border/40 hover:border-cyber-border'
            }`}
          >
            {searchMode === 'web' && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-neon-cyan" />}
            <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center border ${
              searchMode === 'web'
                ? 'border-neon-cyan/50 bg-neon-cyan/10 text-neon-cyan'
                : canUseWebSearch
                  ? 'border-neon-cyan/30 bg-cyber-background/60 text-neon-cyan/85'
                  : 'border-cyber-border/50 bg-cyber-background/60 text-cyber-muted-foreground/60'
            }`}>
              {canUseWebSearch ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            </span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-2">
                <span className={`text-[13px] font-mono font-bold leading-none ${searchMode === 'web' ? 'text-neon-cyan' : canUseWebSearch ? 'text-cyber-foreground/85' : 'text-cyber-foreground/60'}`}>全网搜索</span>
                <span className={`px-1.5 py-[3px] text-[9px] font-mono font-bold leading-none border ${
                  canUseWebSearch
                    ? 'text-neon-cyan border-neon-cyan/40 bg-neon-cyan/10'
                    : 'text-yellow-400 border-yellow-500/40 bg-yellow-500/10'
                }`}>
                  {canUseWebSearch ? `Lv.${WEB_SEARCH_MIN_LEVEL} 已解锁` : `Lv.${WEB_SEARCH_MIN_LEVEL} 解锁`}
                </span>
              </span>
              <span className="block text-[11px] font-mono text-cyber-muted-foreground/70 leading-none mt-1.5 truncate">Wikipedia 百科全网检索</span>
            </span>
            {searchMode === 'web' && <Check className="w-4 h-4 flex-shrink-0 text-neon-cyan" />}
          </button>
        </div>

        {/* 底部状态 */}
        <div className="border-t border-cyber-border/50 bg-cyber-background/50 px-4 py-3">
          {!user ? (
            <p className="flex items-center gap-1.5 text-[11px] font-mono text-cyber-muted-foreground/80 leading-none">
              <Lock className="w-3 h-3 flex-shrink-0" />
              登录并达到 Lv.{WEB_SEARCH_MIN_LEVEL} 后解锁全网搜索
            </p>
          ) : canUseWebSearch ? (
            <p className="flex items-center gap-1.5 text-[11px] font-mono text-neon-cyan/90 leading-none">
              <Check className="w-3 h-3 flex-shrink-0" />
              全网搜索已解锁 · 当前 Lv.{userLevel}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono leading-none">
                <span className="text-cyber-muted-foreground/80">还差 {remainExp} 经验解锁</span>
                <span className="text-cyber-muted-foreground/50">Lv.{userLevel} / Lv.{WEB_SEARCH_MIN_LEVEL}</span>
              </div>
              <div className="mt-2.5 h-1 w-full bg-cyber-border/50 overflow-hidden">
                <div className="h-full bg-neon-cyan transition-all duration-300" style={{ width: `${expProgress}%` }} />
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearch()
  }

  const navItems = [
    { href: '/', label: '首页' },
    { href: '/tools', label: 'AI工具' },
    { href: '/news', label: 'AI资讯' },
    { href: '/trending', label: '趋势榜' },
    { href: '/leaderboard', label: '排行榜' },
    { href: '/opensource', label: '开源项目' },
  ]

  // 用户分享 - 独立高亮显示
  const shareItem = { href: '/user-share', label: '用户分享' }

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <>
      <nav className="sticky top-0 z-50 bg-cyber-background/80 backdrop-blur-md border-b border-cyber-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 xl:px-8">
          <div className="flex items-center justify-between h-16 gap-2 lg:gap-3">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity flex-shrink-0">
              <GlitchLogo />
            </Link>

            {/* Desktop Nav */}
            <div className="hidden lg:flex items-center gap-0.5 xl:gap-1 flex-shrink-0">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative px-1.5 xl:px-2.5 py-2 font-mono text-xs xl:text-sm uppercase tracking-wider transition-all duration-200 whitespace-nowrap ${
                    isActive(item.href)
                      ? 'text-neon-green bg-neon-green/10 border border-neon-green/30'
                      : 'text-cyber-foreground/70 hover:text-neon-green hover:bg-neon-green/5'
                  }`}
                >
                  {item.label}
                  {isActive(item.href) && (
                    <span className="absolute bottom-1 left-1/4 right-1/4 h-px bg-neon-green shadow-neon" />
                  )}
                </Link>
              ))}
              
              {/* 用户分享 - 赛博朋克高亮按钮 */}
              <Link
                href={shareItem.href}
                className={`relative group px-2 xl:px-3.5 py-2 font-mono text-xs xl:text-sm uppercase tracking-[0.1em] xl:tracking-[0.15em] transition-all duration-300 ml-1 xl:ml-3 overflow-hidden whitespace-nowrap ${
                  isActive(shareItem.href)
                    ? 'text-cyber-background'
                    : 'text-neon-magenta hover:text-cyber-background'
                }`}
                style={{
                  clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)'
                }}
              >
                {/* 背景层 */}
                <span className={`absolute inset-0 transition-all duration-300 ${
                  isActive(shareItem.href)
                    ? 'bg-neon-magenta'
                    : 'bg-neon-magenta/20 group-hover:bg-neon-magenta'
                }`} />
                
                {/* 扫描线动画 */}
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <span className="absolute inset-0 bg-gradient-to-b from-transparent via-neon-magenta/20 to-transparent animate-scanline" />
                </span>
                
                {/* 边框发光 */}
                <span className={`absolute inset-0 transition-all duration-300 ${
                  isActive(shareItem.href)
                    ? 'shadow-[inset_0_0_20px_rgba(255,0,255,0.5),0_0_20px_rgba(255,0,255,0.6)]'
                    : 'shadow-[inset_0_0_0_1px_rgba(255,0,255,0.8),0_0_10px_rgba(255,0,255,0.4)] group-hover:shadow-[inset_0_0_20px_rgba(255,0,255,0.5),0_0_30px_rgba(255,0,255,0.8)]'
                }`} />
                
                {/* 角落装饰 */}
                <span className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-neon-magenta" />
                <span className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-neon-magenta" />
                <span className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-neon-magenta" />
                <span className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-neon-magenta" />
                
                {/* 内容 */}
                <span className="relative flex items-center gap-2">
                  {/* 数据流动画 */}
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-neon-cyan opacity-60" style={{ animationDuration: '1.5s' }}></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-gradient-to-br from-neon-cyan to-neon-magenta"></span>
                  </span>
                  <span className="font-bold">{shareItem.label}</span>
                  {/* 小箭头 - xl 以下隐藏 */}
                  <svg className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-1 hidden xl:block" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </span>
                
                {/* 故障效果层 */}
                <span className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none">
                  <span className="absolute top-1/2 left-0 w-full h-px bg-neon-cyan/50 transform -translate-y-1/2 translate-x-full group-hover:animate-glitch-line" />
                </span>
              </Link>
            </div>

            {/* Desktop Search */}
            <div className="hidden lg:flex items-center gap-1.5 xl:gap-2.5 flex-shrink-0">
              <div className="relative flex items-center">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neon-green cursor-pointer z-10"
                  onClick={handleSearch}
                />
                {/* 搜索模式触发按钮 */}
                <div className="absolute left-9 top-1/2 -translate-y-1/2 z-10">
                  <button
                    type="button"
                    onClick={() => { if (!modeMenuOpen) refreshUserLevel(); setModeMenuOpen(!modeMenuOpen) }}
                    onBlur={() => setTimeout(() => setModeMenuOpen(false), 200)}
                    aria-haspopup="menu"
                    aria-expanded={modeMenuOpen}
                    className={`flex items-center gap-1 h-6 pl-1 pr-2.5 text-[11px] font-mono font-bold tracking-wide transition-colors border-r rounded-none ${
                      searchMode === 'web'
                        ? 'text-neon-cyan border-neon-cyan/40 hover:bg-neon-cyan/10'
                        : modeMenuOpen
                          ? 'text-neon-green border-neon-green/40 bg-neon-green/10'
                          : 'text-cyber-muted-foreground hover:text-neon-green hover:bg-cyber-muted/10 border-cyber-border/50'
                    }`}
                  >
                    {searchMode === 'site' ? '站内' : '全网'}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${modeMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder={searchMode === 'site' ? '搜索AI工具...' : '搜索全网...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="input-cyber w-44 xl:w-48 text-xs pl-[96px]"
                />
                {modeMenuOpen && renderSearchModeMenu()}
              </div>
              <Link href="/submit" title="提交工具" aria-label="提交工具" className="btn-cyber text-xs py-2 px-2.5 xl:px-4">
                <Zap className="w-3 h-3 inline" />
                <span className="ml-1">提交</span>
              </Link>

              {/* 通知铃铛 */}
              {user && (
                <Link
                  href="/notifications"
                  className="relative flex items-center justify-center w-9 h-9 border border-cyber-border hover:border-neon-green text-cyber-foreground hover:text-neon-green transition-all"
                  style={{ clipPath: 'polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 4px 100%, 0 calc(100% - 4px))' }}
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-red-500 text-white text-[11px] font-bold flex items-center justify-center font-mono shadow-[0_0_8px_rgba(239,68,68,0.6)]"
                      style={{ clipPath: 'polygon(0 0, calc(100% - 2px) 0, 100% 2px, 100% 100%, 2px 100%, 0 calc(100% - 2px))' }}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
              )}
              
              {/* 用户入口 */}
              {user ? (
                <div className="group" style={{position:'relative', display:'inline-flex', alignItems:'center'}}>
                  <Link 
                    href="/user-center"
                    className="flex items-center gap-1.5 px-2 xl:px-3 py-2 border border-cyber-border hover:border-neon-green transition-colors"
                  >
                    <Avatar
                      userId={user.id}
                      username={user.username}
                      avatarUrl={user.avatarUrl}
                      size="xs"
                    />
                    <span className="text-xs text-cyber-foreground font-mono hidden xl:inline-block max-w-[60px] truncate align-bottom">{user.username}</span>
                    <span className="status-dot status-dot-online" />
                  </Link>
                  {/* 下拉菜单 */}
                  <div style={{position:'absolute', left:'0', top:'100%', marginTop:'4px', background:'#12121a', border:'1px solid #2a2a3a', transition:'all 0.2s', zIndex:'999', width:'100%', whiteSpace:'nowrap'}}
                    className="opacity-0 invisible group-hover:opacity-100 group-hover:visible"
                  >
                    <Link href="/user-center" style={{display:'block', padding:'8px 16px', fontSize:'12px', color:'#e0e0e0', fontFamily:'monospace', textDecoration:'none'}} onMouseOver={e => e.currentTarget.style.background='#1c1c2e'} onMouseOut={e => e.currentTarget.style.background='transparent'}>👤 用户中心</Link>
                    <Link href="/user-center/edit" style={{display:'block', padding:'8px 16px', fontSize:'12px', color:'#e0e0e0', fontFamily:'monospace', textDecoration:'none'}} onMouseOver={e => e.currentTarget.style.background='#1c1c2e'} onMouseOut={e => e.currentTarget.style.background='transparent'}>⚙️ 设置</Link>
                    <button 
                      onClick={() => { 
                        localStorage.removeItem('user'); 
                        localStorage.removeItem('sessionToken'); 
                        fetch('/api/auth/logout', { method: 'POST' }).then(() => {
                          window.location.href = '/'
                        }).catch(() => {
                          window.location.href = '/'
                        })
                      }}
                      style={{display:'block', width:'100%', textAlign:'left', padding:'8px 16px', fontSize:'12px', color:'#ff3366', fontFamily:'monospace', border:'none', background:'transparent', cursor:'pointer'}}
                      onMouseOver={e => e.currentTarget.style.background='#1c1c2e'} onMouseOut={e => e.currentTarget.style.background='transparent'}
                    >🚪 退出登录</button>
                  </div>
                </div>
              ) : (
                <Link 
                  href="/login"
                  className="btn-cyber text-xs py-2 px-2.5 xl:px-4"
                >
                  <User className="hidden xl:inline w-3 h-3 mr-1" />
                  <span>登录</span>
                </Link>
              )}
              
              {/* 主题切换按钮 */}
              <ThemeToggle />
            </div>

            {/* Mobile Actions */}
            <div className="flex items-center gap-2 lg:hidden">
              {/* Mobile Theme Toggle */}
              <div className="scale-75 origin-right">
                <ThemeToggle />
              </div>
              
              {/* Mobile Search Button */}
              <button
                className="p-2 text-cyber-foreground hover:text-neon-green hover:bg-neon-green/10 clip-chamfer-sm transition-colors"
                onClick={() => setIsSearchOpen(true)}
              >
                <Search className="w-5 h-5" />
              </button>
              
              {/* Mobile Submit Button */}
              <Link 
                href="/submit" 
                className="p-2 text-neon-green hover:bg-neon-green/10 clip-chamfer-sm transition-colors"
              >
                <Plus className="w-5 h-5" />
              </Link>

              {/* Mobile Menu Button */}
              <button
                className="p-2 text-cyber-foreground hover:text-neon-green hover:bg-neon-green/10 clip-chamfer-sm transition-colors"
                onClick={() => setIsMenuOpen(true)}
              >
                <Menu className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Search Overlay */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-[60] bg-cyber-background lg:hidden">
          <div className="flex items-center gap-2 p-4 border-b border-cyber-border">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neon-green z-10" />
              <div className="absolute left-9 top-1/2 -translate-y-1/2 z-10">
                <button
                  type="button"
                  onClick={() => { if (!modeMenuOpen) refreshUserLevel(); setModeMenuOpen(!modeMenuOpen) }}
                  onBlur={() => setTimeout(() => setModeMenuOpen(false), 200)}
                  aria-haspopup="menu"
                  aria-expanded={modeMenuOpen}
                  className={`flex items-center gap-1 h-6 pl-1 pr-2.5 text-[11px] font-mono font-bold tracking-wide transition-colors border-r ${
                    searchMode === 'web'
                      ? 'text-neon-cyan border-neon-cyan/40'
                      : modeMenuOpen
                        ? 'text-neon-green border-neon-green/40 bg-neon-green/10'
                        : 'text-cyber-muted-foreground border-cyber-border/50'
                  }`}
                >
                  {searchMode === 'site' ? '站内' : '全网'}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${modeMenuOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>
              <input
                type="text"
                placeholder={searchMode === 'site' ? '搜索AI工具...' : '搜索全网...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
                className="input-cyber w-full pl-[100px]"
              />
              {modeMenuOpen && renderSearchModeMenu()}
            </div>
            <button
              className="px-4 py-3 text-cyber-foreground font-mono hover:text-neon-green transition-colors"
              onClick={() => setIsSearchOpen(false)}
            >
              取消
            </button>
          </div>
          <div className="p-4">
            <p className="text-sm text-cyber-muted-foreground mb-3 font-mono">
              <span className="text-neon-green">{'>'}</span> 热门搜索
            </p>
            <div className="flex flex-wrap gap-2">
              {['ChatGPT', 'Midjourney', 'Claude', 'Stable Diffusion', 'Copilot'].map((term) => (
                <button
                  key={term}
                  className="px-4 py-2 border border-cyber-border text-sm text-cyber-foreground hover:border-neon-green hover:text-neon-green clip-chamfer-sm transition-colors font-mono"
                  onClick={() => {
                    setSearchQuery(term)
                    router.push(`/tools?search=${encodeURIComponent(term)}`)
                    setIsSearchOpen(false)
                  }}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Menu Drawer */}
      {isMenuOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-cyber-background/90 backdrop-blur-sm z-[60] lg:hidden"
            onClick={() => setIsMenuOpen(false)}
          />
          
          {/* Drawer */}
          <div className="fixed top-0 right-0 bottom-0 w-[280px] bg-cyber-card border-l border-cyber-border z-[70] lg:hidden">
            <div className="flex items-center justify-between p-4 border-b border-cyber-border">
              <span className="text-lg font-orbitron font-bold text-cyber-foreground">菜单</span>
              <button
                className="p-2 text-cyber-foreground hover:text-neon-green hover:bg-neon-green/10 clip-chamfer-sm transition-colors"
                onClick={() => setIsMenuOpen(false)}
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="py-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center px-4 py-3 mx-2 font-mono text-sm uppercase tracking-wider clip-chamfer-sm transition-colors ${
                    isActive(item.href)
                      ? 'text-neon-green bg-neon-green/10 border border-neon-green/30'
                      : 'text-cyber-foreground hover:text-neon-green hover:bg-neon-green/5'
                  }`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.label}
                  {isActive(item.href) && (
                    <span className="ml-auto w-2 h-2 bg-neon-green glow-green" />
                  )}
                </Link>
              ))}
              
              {/* 移动端用户分享 - 赛博朋克高亮 */}
              <Link
                href={shareItem.href}
                className={`relative flex items-center px-4 py-3.5 mx-2 mt-3 font-mono text-sm uppercase tracking-[0.15em] overflow-hidden ${
                  isActive(shareItem.href)
                    ? 'text-cyber-background bg-neon-magenta'
                    : 'text-neon-magenta bg-neon-magenta/20'
                }`}
                style={{
                  clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)'
                }}
                onClick={() => setIsMenuOpen(false)}
              >
                {/* 发光边框 */}
                <span className={`absolute inset-0 ${
                  isActive(shareItem.href)
                    ? 'shadow-[inset_0_0_15px_rgba(255,0,255,0.5)]'
                    : 'shadow-[inset_0_0_0_1px_rgba(255,0,255,0.8)]'
                }`} />
                
                {/* 角落装饰 */}
                <span className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-neon-cyan" />
                <span className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-neon-cyan" />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-neon-cyan" />
                <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-neon-cyan" />
                
                <span className="relative flex items-center gap-3">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-neon-cyan opacity-50" style={{ animationDuration: '1.5s' }}></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-gradient-to-br from-neon-cyan to-neon-magenta"></span>
                  </span>
                  <span className="font-bold">{shareItem.label}</span>
                </span>
                
                {isActive(shareItem.href) && (
                  <span className="ml-auto flex items-center gap-1 text-xs opacity-80">
                    <span className="w-1.5 h-1.5 bg-cyber-background rounded-full animate-pulse" />
                    当前
                  </span>
                )}
              </Link>
            </div>
            
            <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-cyber-border">
              <Link
                href="/submit"
                className="flex items-center justify-center gap-2 w-full py-3 btn-cyber-glow"
                onClick={() => setIsMenuOpen(false)}
              >
                <Zap className="w-5 h-5" />
                提交工具
              </Link>
            </div>
          </div>
        </>
      )}

      {/* 全网搜索面板 */}
      {showExternal && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-24">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowExternal(false)} />
          <ExternalSearch initialQuery={externalQuery} onClose={() => setShowExternal(false)} />
        </div>
      )}

      {/* Toast 提示 */}
      {toast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[200] animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="bg-red-500/90 text-white px-6 py-3 clip-chamfer-sm shadow-[0_0_20px_rgba(255,51,102,0.3)] font-mono text-sm flex items-center gap-2 border border-red-400/30">
            <span>⚠</span>
            {toast}
          </div>
        </div>
      )}
    </>
  )
}
