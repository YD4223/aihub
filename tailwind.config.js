/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Cyberpunk Design System Colors - Dark Mode (Default)
        cyber: {
          background: 'rgb(var(--cyber-background-rgb) / <alpha-value>)',
          foreground: 'rgb(var(--cyber-foreground-rgb) / <alpha-value>)',
          card: 'rgb(var(--cyber-card-rgb) / <alpha-value>)',
          muted: 'rgb(var(--cyber-muted-rgb) / <alpha-value>)',
          'muted-foreground': 'rgb(var(--cyber-muted-foreground-rgb) / <alpha-value>)',
          border: 'rgb(var(--cyber-border-rgb) / <alpha-value>)',
          input: 'rgb(var(--cyber-input-rgb) / <alpha-value>)',
          ring: 'rgb(var(--cyber-ring-rgb) / <alpha-value>)',
          destructive: 'rgb(var(--cyber-destructive-rgb) / <alpha-value>)',
        },
        // Neon accent colors
        // 冬季主题强调色：跟随 CSS 变量（白昼/黑夜自动切换）
        neon: {
          green: 'rgb(var(--accent-primary-rgb) / <alpha-value>)',
          magenta: 'rgb(var(--accent-magenta-rgb) / <alpha-value>)',
          cyan: 'rgb(var(--accent-cyan-rgb) / <alpha-value>)',
          yellow: 'rgb(var(--accent-yellow-rgb) / <alpha-value>)',
          red: 'rgb(var(--accent-red-rgb) / <alpha-value>)',
        },
        // Legacy primary (keep for compatibility)
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          900: '#1e3a8a',
        },
      },
      fontFamily: {
        orbitron: ['Orbitron', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
        tech: ['Share Tech Mono', 'monospace'],
      },
      boxShadow: {
        // 柔和光晕/卡片阴影（由主题变量控制）
        'neon': 'var(--shadow-neon)',
        'neon-sm': 'var(--shadow-neon-sm)',
        'neon-lg': 'var(--shadow-neon-lg)',
        'neon-secondary': 'var(--shadow-neon-secondary)',
        'neon-tertiary': 'var(--shadow-neon-tertiary)',
        'neon-red': 'var(--shadow-neon-red)',
        'neon-yellow': 'var(--shadow-neon-yellow)',
      },
      textShadow: {
        'neon': '0 0 12px rgba(var(--accent-primary-rgb), 0.45)',
        'neon-lg': '0 0 22px rgba(var(--accent-cyan-rgb), 0.3)',
        'glitch': '-2px 0 rgb(var(--accent-magenta-rgb)), 2px 0 rgb(var(--accent-cyan-rgb))',
      },
      animation: {
        'blink': 'blink 1s step-end infinite',
        'glitch': 'glitch 0.3s ease-in-out infinite',
        'scanline': 'scanline 8s linear infinite',
        'rgb-shift': 'rgbShift 2s ease-in-out infinite',
        'pulse-neon': 'pulseNeon 2s ease-in-out infinite',
        'flicker': 'flicker 3s linear infinite',
      },
      keyframes: {
        blink: {
          '50%': { opacity: '0' },
        },
        glitch: {
          '0%, 100%': { transform: 'translate(0)' },
          '20%': { transform: 'translate(-2px, 2px)' },
          '40%': { transform: 'translate(2px, -2px)' },
          '60%': { transform: 'translate(-1px, -1px)' },
          '80%': { transform: 'translate(1px, 1px)' },
        },
        scanline: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
        rgbShift: {
          '0%, 100%': { textShadow: '-2px 0 rgb(var(--accent-magenta-rgb)), 2px 0 rgb(var(--accent-cyan-rgb))' },
          '50%': { textShadow: '2px 0 rgb(var(--accent-magenta-rgb)), -2px 0 rgb(var(--accent-cyan-rgb))' },
        },
        pulseNeon: {
          '0%, 100%': { boxShadow: 'var(--shadow-neon-sm)' },
          '50%': { boxShadow: 'var(--shadow-neon)' },
        },
        flicker: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.95' },
          '52%': { opacity: '0.5' },
          '54%': { opacity: '0.95' },
          '90%': { opacity: '0.9' },
          '92%': { opacity: '0.5' },
          '94%': { opacity: '0.9' },
        },
      },
      clipPath: {
        'chamfer': 'polygon(0 10px, 10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px))',
        'chamfer-sm': 'polygon(0 6px, 6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px))',
        'chamfer-lg': 'polygon(0 16px, 16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px))',
      },
    },
  },
  plugins: [
    // Custom plugin for clip-path utilities
    function({ addUtilities }) {
      addUtilities({
        '.clip-chamfer': {
          clipPath: 'polygon(0 10px, 10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px))',
        },
        '.clip-chamfer-sm': {
          clipPath: 'polygon(0 6px, 6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px))',
        },
        '.clip-chamfer-lg': {
          clipPath: 'polygon(0 16px, 16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px))',
        },
        '.text-shadow-neon': {
          textShadow: '0 0 12px rgba(var(--accent-primary-rgb), 0.45)',
        },
        '.text-shadow-neon-lg': {
          textShadow: '0 0 22px rgba(var(--accent-cyan-rgb), 0.32)',
        },
        '.text-shadow-glitch': {
          textShadow: '-2px 0 rgb(var(--accent-magenta-rgb)), 2px 0 rgb(var(--accent-cyan-rgb))',
        },
      })
    },
  ],
}
