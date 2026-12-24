import { prisma } from '@/lib/prisma'

export interface BannedIdentityInput {
  email?: string | null
  githubId?: string | null
  githubUsername?: string | null
  username?: string | null
  reason?: string | null
  originalUserId?: number | null
  bannedBy?: number | null
}

function normalizeEmail(email?: string | null): string | null {
  const value = typeof email === 'string' ? email.trim().toLowerCase() : ''
  return value || null
}

function normalizeGithubId(githubId?: string | null): string | null {
  const value = githubId != null ? String(githubId).trim() : ''
  return value || null
}

export async function findBannedIdentity(
  input: { email?: string | null; githubId?: string | null; username?: string | null },
  db: any = prisma,
) {
  const email = normalizeEmail(input.email)
  const githubId = normalizeGithubId(input.githubId)
  const username = input.username?.trim() || null

  const or: any[] = []
  if (email) or.push({ email })
  if (githubId) or.push({ githubId })
  if (username) or.push({ username })
  if (or.length === 0) return null

  return db.bannedEmail.findFirst({ where: { OR: or } })
}

export async function recordBannedIdentity(input: BannedIdentityInput, db: any = prisma) {
  const email = normalizeEmail(input.email)
  const githubId = normalizeGithubId(input.githubId)
  if (!email && !githubId) return null

  const data = {
    githubUsername: input.githubUsername?.trim() || null,
    username: input.username?.trim() || null,
    reason: input.reason?.trim() || null,
    originalUserId: input.originalUserId ?? null,
    bannedBy: input.bannedBy ?? null,
  }

  const or: any[] = []
  if (email) or.push({ email })
  if (githubId) or.push({ githubId })
  const existing = await db.bannedEmail.findFirst({ where: { OR: or } })

  if (existing) {
    return db.bannedEmail.update({
      where: { id: existing.id },
      data: { ...data, ...(email ? { email } : {}), ...(githubId ? { githubId } : {}) },
    })
  }

  return db.bannedEmail.create({
    data: { ...data, email, githubId },
  })
}

export async function removeBannedIdentity(
  input: { email?: string | null; githubId?: string | null },
  db: any = prisma,
) {
  const email = normalizeEmail(input.email)
  const githubId = normalizeGithubId(input.githubId)
  const or: any[] = []
  if (email) or.push({ email })
  if (githubId) or.push({ githubId })
  if (or.length === 0) return { count: 0 }
  return db.bannedEmail.deleteMany({ where: { OR: or } })
}
