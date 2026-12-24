import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyAdmin } from '@/lib/auth'
import { isHttpUrl, validateToolWebsite, validateToolGithub, normalizeLinkForCompare } from '@/lib/tool-links'

const ALLOWED_PRICING = ['FREE', 'FREEMIUM', 'PAID', 'OPEN_SOURCE']

// PATCH /api/admin/shares/[id] 编辑分享 / 用户提交的工具信息
export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const shareId = parseInt(params.id)
    if (!Number.isInteger(shareId)) {
      return NextResponse.json({ error: '无效的分享 ID' }, { status: 400 })
    }

    const existing = await prisma.share.findUnique({ where: { id: shareId } })
    if (!existing) {
      return NextResponse.json({ error: '分享不存在' }, { status: 404 })
    }

    const body = await request.json()
    const data: Record<string, any> = {}
    const isTool = existing.type === 'tool'

    if (body.content !== undefined) {
      const content = typeof body.content === 'string' ? body.content.trim() : ''
      if (!content) return NextResponse.json({ error: '分享内容不能为空' }, { status: 400 })
      if (content.length > 5000) return NextResponse.json({ error: '分享内容过长（最多 5000 字）' }, { status: 400 })
      data.content = content
    }

    if (isTool) {
      if (body.submitToolName !== undefined) {
        const name = typeof body.submitToolName === 'string' ? body.submitToolName.trim() : ''
        if (!name) return NextResponse.json({ error: '工具名称不能为空' }, { status: 400 })
        if (name.length > 100) return NextResponse.json({ error: '工具名称过长（最多 100 字）' }, { status: 400 })
        data.submitToolName = name
      }

      if (body.submitToolWebsite !== undefined) {
        const website = typeof body.submitToolWebsite === 'string' ? body.submitToolWebsite.trim() : ''
        const websiteError = validateToolWebsite(website)
        if (websiteError) {
          return NextResponse.json({ error: websiteError }, { status: 400 })
        }
        data.submitToolWebsite = website
      }

      if (body.submitToolDesc !== undefined) {
        const desc = typeof body.submitToolDesc === 'string' ? body.submitToolDesc.trim() : ''
        if (desc.length > 2000) return NextResponse.json({ error: '工具描述过长（最多 2000 字）' }, { status: 400 })
        data.submitToolDesc = desc || null
      }

      if (body.submitToolCategory !== undefined) {
        const category = typeof body.submitToolCategory === 'string' ? body.submitToolCategory.trim() : ''
        if (category) {
          const categories = await prisma.category.findMany({ select: { name: true } })
          if (!categories.some(c => c.name === category)) {
            return NextResponse.json({ error: '分类不存在，请从列表中选择' }, { status: 400 })
          }
          data.submitToolCategory = category
        } else {
          data.submitToolCategory = null
        }
      }

      if (body.submitToolPricing !== undefined) {
        const pricing = typeof body.submitToolPricing === 'string' ? body.submitToolPricing.trim() : ''
        if (pricing && !ALLOWED_PRICING.includes(pricing)) {
          return NextResponse.json({ error: '无效的定价类型' }, { status: 400 })
        }
        data.submitToolPricing = pricing || null
      }

      if (body.submitToolGithub !== undefined) {
        const github = typeof body.submitToolGithub === 'string' ? body.submitToolGithub.trim() : ''
        // 后台编辑允许留空旧数据，但填写了就必须是 github.com 上的项目地址
        const githubError = validateToolGithub(github, false)
        if (githubError) {
          return NextResponse.json({ error: githubError }, { status: 400 })
        }
        data.submitToolGithub = github || null
      }

      if (body.submitToolLogo !== undefined) {
        const logo = typeof body.submitToolLogo === 'string' ? body.submitToolLogo.trim() : ''
        if (logo && (logo.length > 500 || !isHttpUrl(logo))) {
          return NextResponse.json({ error: 'Logo 链接格式不对，需以 http:// 或 https:// 开头' }, { status: 400 })
        }
        data.submitToolLogo = logo || null
      }
    }

    if (body.tags !== undefined) {
      const tags = typeof body.tags === 'string' ? body.tags.trim() : ''
      if (tags.length > 200) return NextResponse.json({ error: '标签过长（最多 200 字）' }, { status: 400 })
      data.tags = tags || null
    }

    if (isTool) {
      const finalWebsite = data.submitToolWebsite !== undefined ? data.submitToolWebsite : existing.submitToolWebsite
      const finalGithub = data.submitToolGithub !== undefined ? data.submitToolGithub : existing.submitToolGithub
      if (finalWebsite && finalGithub && normalizeLinkForCompare(finalWebsite) === normalizeLinkForCompare(finalGithub)) {
        return NextResponse.json({ error: '官网链接和 GitHub 链接不能相同' }, { status: 400 })
      }
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: '没有需要保存的内容' }, { status: 400 })
    }

    const share = await prisma.share.update({
      where: { id: shareId },
      data,
    })

    return NextResponse.json({ success: true, share })
  } catch (error) {
    console.error('编辑分享失败:', error)
    return NextResponse.json({ error: '保存失败，请稍后重试' }, { status: 500 })
  }
}

// DELETE /api/admin/shares/[id] 删除分享
export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  // 鉴权
  const auth = await verifyAdmin(request)
  if (auth instanceof NextResponse) return auth

  try {
    const shareId = parseInt(params.id)
    if (!Number.isInteger(shareId)) {
      return NextResponse.json({ error: '无效的分享 ID' }, { status: 400 })
    }

    // 先删除关联评论，再删除分享（避免外键约束报错）
    await prisma.$executeRawUnsafe('DELETE FROM share_comments WHERE "shareId" = $1', shareId)
    await prisma.$executeRawUnsafe('DELETE FROM shares WHERE id = $1', shareId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('删除分享失败:', error)
    return NextResponse.json({ error: '删除失败' }, { status: 500 })
  }
}
