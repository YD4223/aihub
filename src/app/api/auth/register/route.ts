import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { verifyCode } from '@/lib/email'
import { findBannedIdentity } from '@/lib/banned'
import { verifySubmissionGuard } from '@/lib/anti-bot'

// 写入验证码日志
async function logVerification(params: {
  email: string
  ipAddress?: string | null
  userAgent?: string | null
  success: boolean
  reason?: string
}) {
  try {
    await prisma.$executeRawUnsafe(
      `INSERT INTO verification_logs (email, "ipAddress", "userAgent", "sentAt", success, reason) VALUES ($1, $2, $3, NOW(), $4, $5)`,
      params.email, params.ipAddress || null, params.userAgent || null, params.success, params.reason || null
    )
  } catch (err) {
    // 日志写入失败不影响主流程
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { username, email: rawEmail, password, code } = body

    // 防机器人：蜜罐 + 时间戳 + Turnstile（如已配置）
    const guardError = await verifySubmissionGuard(request, body)
    if (guardError) return guardError

    const email = rawEmail?.toLowerCase()
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || null
    const userAgent = request.headers.get('user-agent') || null

    if (!username || !email || !password) {
      return NextResponse.json(
        { error: '用户名、邮箱和密码不能为空' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: '密码至少需要6位' },
        { status: 400 }
      )
    }

    // 邮箱格式校验（仅支持QQ邮箱）
    if (!email.endsWith('@qq.com')) {
      return NextResponse.json({ error: '目前仅支持QQ邮箱注册' }, { status: 400 })
    }

    // 永久封禁邮箱黑名单：账号被删除后仍禁止重新注册
    const bannedIdentity = await findBannedIdentity({ email })
    if (bannedIdentity) {
      await logVerification({ email, ipAddress, userAgent, success: false, reason: '邮箱已永久封禁，禁止注册' })
      return NextResponse.json({ error: '该邮箱已被永久封禁，无法注册' }, { status: 403 })
    }

    // 校验验证码
    if (!code) {
      return NextResponse.json({ error: '请输入邮箱验证码' }, { status: 400 })
    }
    
    const codeValid = await verifyCode(email, code).catch(() => false)
    if (!codeValid) {
      await logVerification({ email, ipAddress, userAgent, success: false, reason: '验证码错误或已过期' })
      return NextResponse.json({ error: '验证码错误或已过期，请重新获取' }, { status: 400 })
    }

    // 检查邮箱是否已存在
    const existingEmail = await (prisma as any).user.findUnique({
      where: { email }
    })

    if (existingEmail) {
      await logVerification({ email, ipAddress, userAgent, success: false, reason: '注册失败：邮箱已注册' })
      return NextResponse.json(
        { error: '该邮箱已被注册' },
        { status: 409 }
      )
    }

    // 检查用户名是否已存在
    const existingUsername = await (prisma as any).user.findUnique({
      where: { username }
    })

    if (existingUsername) {
      await logVerification({ email, ipAddress, userAgent, success: false, reason: '注册失败：用户名已存在' })
      return NextResponse.json(
        { error: '该用户名已被使用' },
        { status: 409 }
      )
    }

    // 密码加密
    const hashedPassword = await bcrypt.hash(password, 10)

    // 创建用户
    const user = await (prisma as any).user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        role: 'USER',
        emailVerified: new Date(),
      }
    })

    // 生成 sessionToken
    const sessionToken = crypto.randomUUID()
    await prisma.$executeRawUnsafe(
      `UPDATE users SET "sessionToken" = $1 WHERE id = ${user.id}`,
      sessionToken
    )

    // 返回用户信息（不包含密码）
    const { password: _, ...userWithoutPassword } = user

    await logVerification({ email, ipAddress, userAgent, success: true, reason: '注册成功' })

    const res = NextResponse.json({
      message: '注册成功',
      user: { ...userWithoutPassword, level: 1, exp: 0 },
      sessionToken
    })
    res.cookies.set('auth_token', sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    })
    return res
  } catch (error: any) {
    console.error('注册错误:', error)
    return NextResponse.json(
      { error: '注册失败: ' + (error.message || '请稍后重试') },
      { status: 500 }
    )
  }
}
