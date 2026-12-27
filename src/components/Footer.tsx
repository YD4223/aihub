import Link from 'next/link'
import { BrainCircuit, Github, Mail, Radio, ExternalLink } from 'lucide-react'
import FriendLinksBar from './FriendLinksBar'
import SiteStatusBar from './SiteStatusBar'

// Telegram 图标组件
function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
    </svg>
  )
}

// B站图标组件
function BilibiliIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373z"/>
    </svg>
  )
}

// X/Twitter 图标组件
function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  )
}

export default function Footer() {
  return (
    <footer className="footer-glass">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="col-span-1 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4 group">
              <div className="relative">
                <BrainCircuit className="w-6 h-6 text-neon-green" />
                {/* Glitch effect layers */}
                <div className="absolute inset-0 w-6 h-6 text-neon-magenta opacity-0 group-hover:opacity-70 group-hover:translate-x-[1px] transition-all duration-100">
                  <BrainCircuit className="w-6 h-6" />
                </div>
                <div className="absolute inset-0 w-6 h-6 text-neon-cyan opacity-0 group-hover:opacity-70 group-hover:-translate-x-[1px] transition-all duration-100">
                  <BrainCircuit className="w-6 h-6" />
                </div>
              </div>
              <span className="text-lg font-orbitron font-black text-cyber-foreground tracking-wider">
                <span className="text-neon-green">AI</span>
                <span className="relative">
                  HUB
                  <span className="absolute -bottom-1 left-0 w-full h-0.5 bg-gradient-to-r from-neon-green via-neon-cyan to-neon-magenta" />
                </span>
              </span>
            </Link>
            <p className="text-sm text-cyber-muted-foreground font-mono">
              发现全球最新最热的AI工具、开源项目和AI资讯
            </p>
          </div>

          {/* Links */}
          <div>
            <h3 className="text-cyber-foreground font-orbitron font-bold mb-4 tracking-[0.16em] text-xs uppercase flex items-center gap-2">
              <span className="h-3 w-1 rounded-full bg-gradient-to-b from-neon-cyan to-neon-green" />
              导航
            </h3>
            <ul className="space-y-2.5 text-sm font-mono">
              <li><Link href="/tools" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">AI工具</Link></li>
              <li><Link href="/news" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">AI资讯</Link></li>
              <li><Link href="/leaderboard" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">排行榜</Link></li>
              <li><Link href="/user-share" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">用户分享</Link></li>
              <li><Link href="/trending" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">趋势榜</Link></li>
              <li><Link href="/opensource" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">开源项目</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-cyber-foreground font-orbitron font-bold mb-4 tracking-[0.16em] text-xs uppercase flex items-center gap-2">
              <span className="h-3 w-1 rounded-full bg-gradient-to-b from-neon-magenta to-neon-yellow" />
              资源
            </h3>
            <ul className="space-y-2.5 text-sm font-mono">
              <li><Link href="/about" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">关于我们</Link></li>
              <li><Link href="/submit" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">提交工具</Link></li>
              <li><Link href="/changelog" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">更新日志</Link></li>
              <li><Link href="/community" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">社区公约</Link></li>
              <li><Link href="/rss" className="inline-block text-cyber-muted-foreground hover:text-neon-green hover:translate-x-0.5 transition-all">RSS订阅</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-cyber-foreground font-orbitron font-bold mb-4 tracking-[0.16em] text-xs uppercase flex items-center gap-2">
              <span className="h-3 w-1 rounded-full bg-gradient-to-b from-neon-yellow to-neon-magenta" />
              关注我
            </h3>
            <div className="flex gap-2.5">
              <a 
                href="https://github.com/YD4223" 
                target="_blank" 
                rel="noopener noreferrer" 
                title="GitHub"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyber-border/70 bg-cyber-card/40 text-cyber-muted-foreground hover:text-neon-green hover:border-neon-green/50 hover:-translate-y-0.5 transition-all"
              >
                <Github className="w-5 h-5" />
              </a>
              <a 
                href="https://x.com/PengSharw9966" 
                target="_blank" 
                rel="noopener noreferrer" 
                title="X (Twitter)"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyber-border/70 bg-cyber-card/40 text-cyber-muted-foreground hover:text-neon-green hover:border-neon-green/50 hover:-translate-y-0.5 transition-all"
              >
                <XIcon className="w-5 h-5" />
              </a>
              <a 
                href="https://b23.tv/smNNJTa" 
                target="_blank" 
                rel="noopener noreferrer" 
                title="Bilibili"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyber-border/70 bg-cyber-card/40 text-cyber-muted-foreground hover:text-neon-green hover:border-neon-green/50 hover:-translate-y-0.5 transition-all"
              >
                <BilibiliIcon className="w-5 h-5" />
              </a>
              <a 
                href="https://t.me/AT9966p" 
                target="_blank" 
                rel="noopener noreferrer" 
                title="Telegram"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyber-border/70 bg-cyber-card/40 text-cyber-muted-foreground hover:text-neon-green hover:border-neon-green/50 hover:-translate-y-0.5 transition-all"
              >
                <TelegramIcon className="w-5 h-5" />
              </a>
              <a 
                href="mailto:aihub@office.bo.edu.kg" 
                title="商务合作"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyber-border/70 bg-cyber-card/40 text-cyber-muted-foreground hover:text-neon-green hover:border-neon-green/50 hover:-translate-y-0.5 transition-all"
              >
                <Mail className="w-5 h-5" />
              </a>
            </div>
            <a 
              href="mailto:aihub@office.bo.edu.kg"
              className="text-xs text-cyber-muted-foreground mt-2 font-mono hover:text-neon-green transition-colors block"
            >
              商务合作
            </a>
          </div>
        </div>

        <FriendLinksBar />

        <div className="mt-10 border-t border-cyber-border/70 pt-6">
          {/* 免责声明 */}
          <p className="text-xs text-cyber-muted-foreground/60 text-center mb-4 px-4 font-mono">
            免责声明：本站所有工具和资源均来源于网络收集和网友分享，仅供学习交流使用。如有侵权或不妥之处，请联系我们及时处理。使用本站工具产生的任何风险和后果由用户自行承担，本站不承担任何责任。
          </p>

          {/* 网站运行状态 */}
          <div className="mb-4">
            <SiteStatusBar />
          </div>

          <div className="flex items-center justify-center gap-2 text-sm text-cyber-muted-foreground font-mono">
            <Radio className="w-4 h-4 text-neon-green animate-pulse" />
            <span>© 2026 AI Hub. All rights reserved.</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
