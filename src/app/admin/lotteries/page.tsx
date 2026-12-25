'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Gift, Plus, Pencil, Trash2, Trophy, Users, RefreshCw, Loader2, X,
  ExternalLink, Clock, Shuffle, ArrowLeft, ShieldAlert,
} from 'lucide-react'

interface Winner {
  id: number
  username: string
  avatarUrl?: string | null
}

interface LotteryItem {
  id: number
  content: string
  status: string
  createdAt: string
  prize: string
  endsAt: string | null
  winnerCount: number
  drawnAt: string | null
  author: string
  entryCount: number
  winners: Winner[]
  phase: 'running' | 'ended' | 'drawn' | 'offline'
}

interface EntryItem {
  id: number
  isWinner: boolean
  createdAt: string
  user: { id: number; username: string; avatarUrl?: string | null }
}

const PHASE_LABEL: Record<LotteryItem['phase'], { label: string; cls: string }> = {
  running: { label: '进行中', cls: 'bg-green-100 text-green-700' },
  ended: { label: '已截止·待开奖', cls: 'bg-amber-100 text-amber-700' },
  drawn: { label: '已开奖', cls: 'bg-blue-100 text-blue-700' },
  offline: { label: '已下架', cls: 'bg-gray-100 text-gray-500' },
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function formatDate(v?: string | Date | null) {
  if (!v) return '—'
  return new Date(v).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

function toLocalInput(v?: string | Date | null) {
  if (!v) return ''
  const d = new Date(v)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function defaultEnd() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(20, 0, 0, 0)
  return toLocalInput(d)
}

export default function AdminLotteriesPage() {
  const [list, setList] = useState<LotteryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [error, setError] = useState('')

  // 新建表单
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ prize: '', content: '', endsAt: defaultEnd(), winnerCount: '1' })

  // 编辑弹窗
  const [editing, setEditing] = useState<LotteryItem | null>(null)
  const [saving, setSaving] = useState(false)
  const [editForm, setEditForm] = useState({ prize: '', content: '', endsAt: '', winnerCount: '1', status: 'approved' })

  // 参与名单弹窗
  const [entriesFor, setEntriesFor] = useState<LotteryItem | null>(null)
  const [entries, setEntries] = useState<EntryItem[]>([])
  const [entriesLoading, setEntriesLoading] = useState(false)

  const [actingId, setActingId] = useState<number | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/lotteries')
      if (res.status === 401 || res.status === 403) {
        setDenied(true)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '加载失败')
      setList(data.lotteries || [])
    } catch (e: any) {
      setError(e.message || '加载失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleCreate() {
    setError('')
    if (!form.prize.trim()) return setError('请填写奖品名称')
    if (!form.endsAt) return setError('请选择开奖时间')
    if (new Date(form.endsAt).getTime() <= Date.now()) return setError('开奖时间必须晚于当前时间')
    setCreating(true)
    try {
      const res = await fetch('/api/admin/lotteries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prize: form.prize.trim(),
          content: form.content.trim(),
          endsAt: new Date(form.endsAt).toISOString(),
          winnerCount: parseInt(form.winnerCount, 10),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '新建失败')
      setShowCreate(false)
      setForm({ prize: '', content: '', endsAt: defaultEnd(), winnerCount: '1' })
      await load()
    } catch (e: any) {
      setError(e.message || '新建失败')
    } finally {
      setCreating(false)
    }
  }

  function openEdit(item: LotteryItem) {
    setEditing(item)
    setEditForm({
      prize: item.prize,
      content: item.content,
      endsAt: toLocalInput(item.endsAt),
      winnerCount: String(item.winnerCount || 1),
      status: item.status,
    })
  }

  async function handleSaveEdit() {
    if (!editing) return
    setError('')
    setSaving(true)
    try {
      const payload: any = {
        prize: editForm.prize.trim(),
        content: editForm.content.trim(),
        winnerCount: parseInt(editForm.winnerCount, 10),
        status: editForm.status,
      }
      // 已开奖的抽奖不再允许修改开奖时间；未开奖才提交时间
      if (!editing.drawnAt && editForm.endsAt) {
        payload.endsAt = new Date(editForm.endsAt).toISOString()
      }
      const res = await fetch(`/api/admin/lotteries/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '保存失败')
      setEditing(null)
      await load()
    } catch (e: any) {
      setError(e.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  async function handleDraw(item: LotteryItem) {
    const redraw = Boolean(item.drawnAt)
    const msg = redraw
      ? `确定要重新开奖吗？将从 ${item.entryCount} 位参与者中重新抽取 ${item.winnerCount} 位中奖者，原中奖名单会被替换。`
      : `确定为「${item.prize}」开奖吗？将从 ${item.entryCount} 位参与者中抽取 ${item.winnerCount} 位中奖者。`
    if (!confirm(msg)) return
    setActingId(item.id)
    setError('')
    try {
      const res = await fetch(`/api/admin/lotteries/${item.id}/draw`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '开奖失败')
      await load()
    } catch (e: any) {
      setError(e.message || '开奖失败')
    } finally {
      setActingId(null)
    }
  }

  async function handleDelete(item: LotteryItem) {
    if (!confirm(`确定删除抽奖「${item.prize}」吗？参与记录与评论会一并删除，不可恢复。`)) return
    setActingId(item.id)
    setError('')
    try {
      const res = await fetch(`/api/admin/lotteries/${item.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '删除失败')
      await load()
    } catch (e: any) {
      setError(e.message || '删除失败')
    } finally {
      setActingId(null)
    }
  }

  async function openEntries(item: LotteryItem) {
    setEntriesFor(item)
    setEntries([])
    setEntriesLoading(true)
    try {
      const res = await fetch(`/api/admin/lotteries/${item.id}/entries`)
      const data = await res.json()
      if (res.ok) setEntries(data.entries || [])
    } catch {}
    setEntriesLoading(false)
  }

  const runningCount = list.filter((i) => i.phase === 'running').length
  const endedCount = list.filter((i) => i.phase === 'ended').length
  const drawnCount = list.filter((i) => i.phase === 'drawn').length

  if (denied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-red-500" />
          <p className="font-semibold text-gray-900">无权限访问抽奖管理</p>
          <p className="mt-1 text-sm text-gray-500">请使用管理员账号登录后再进入后台</p>
          <Link href="/admin" className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800">
            <ArrowLeft className="h-4 w-4" /> 返回后台
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-50 hover:text-gray-900"
            >
              <ArrowLeft className="h-4 w-4" /> 返回后台
            </Link>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight text-gray-900">抽奖管理</h1>
              <p className="text-xs text-gray-500">发布抽奖 · 查看参与名单 · 开奖 / 重抽</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/user-share?tab=lottery"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-50 hover:text-gray-900"
            >
              <ExternalLink className="h-4 w-4" /> 查看前台抽奖页
            </Link>
            <button
              onClick={load}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-50 hover:text-gray-900"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> 刷新
            </button>
            <button
              onClick={() => { setShowCreate((v) => !v); setError('') }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-600"
            >
              <Plus className="h-4 w-4" /> 新建抽奖
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* 概览 */}
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: '全部抽奖', value: list.length, icon: Gift, cls: 'bg-amber-100 text-amber-600' },
            { label: '进行中', value: runningCount, icon: Clock, cls: 'bg-green-100 text-green-600' },
            { label: '待开奖', value: endedCount, icon: RefreshCw, cls: 'bg-orange-100 text-orange-600' },
            { label: '已开奖', value: drawnCount, icon: Trophy, cls: 'bg-blue-100 text-blue-600' },
          ].map((s) => (
            <div key={s.label} className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <div>
                <div className="text-xs font-medium text-gray-500">{s.label}</div>
                <div className="mt-1 text-2xl font-bold text-gray-900">{s.value}</div>
              </div>
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.cls}`}>
                <s.icon className="h-5 w-5" />
              </span>
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* 新建表单 */}
        {showCreate && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
                <Gift className="h-5 w-5 text-amber-500" /> 新建抽奖活动
              </h2>
              <button onClick={() => setShowCreate(false)} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">🎁 奖品名称 *</label>
                <input
                  type="text"
                  value={form.prize}
                  onChange={(e) => setForm({ ...form, prize: e.target.value })}
                  maxLength={100}
                  placeholder="例如：ChatGPT Plus 月卡 / 10 元红包 / 站内 500 积分"
                  className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">⏰ 开奖时间 *</label>
                  <input
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                    className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">🏆 中奖人数 *</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.winnerCount}
                    onChange={(e) => setForm({ ...form, winnerCount: e.target.value })}
                    className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-gray-700">活动说明 / 抽奖规则（选填）</label>
                <textarea
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  rows={3}
                  placeholder="写清活动规则、领奖方式等，例如：开奖后请中奖用户私信站长领取奖品，7 天内未领取视为放弃。"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button onClick={() => setShowCreate(false)} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50">
                取消
              </button>
              <button
                onClick={handleCreate}
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {creating ? '发布中...' : '发布抽奖'}
              </button>
            </div>
          </div>
        )}

        {/* 列表 */}
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-20 text-gray-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 加载中...
          </div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-20 text-center">
            <Gift className="mx-auto mb-3 h-10 w-10 text-gray-300" />
            <p className="font-medium text-gray-600">还没有抽奖活动</p>
            <p className="mt-1 text-sm text-gray-400">点击右上角「新建抽奖」发布第一期抽奖</p>
          </div>
        ) : (
          <div className="space-y-4">
            {list.map((item) => {
              const phase = PHASE_LABEL[item.phase]
              const acting = actingId === item.id
              return (
                <div key={item.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${phase.cls}`}>{phase.label}</span>
                        <h3 className="truncate text-base font-bold text-gray-900">🎁 {item.prize || '未填写奖品'}</h3>
                        <span className="text-xs text-gray-400">#{item.id} · {item.author || '站长'}</span>
                      </div>
                      <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-600">
                        {item.content}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {item.drawnAt ? `开奖时间：${formatDate(item.drawnAt)}` : `截止开奖：${formatDate(item.endsAt)}`}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {item.entryCount} 人参与
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="h-3.5 w-3.5" />
                          中奖 {item.winnerCount} 人
                        </span>
                      </div>
                      {item.winners.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-amber-600">中奖名单：</span>
                          {item.winners.map((w) => (
                            <span key={w.id} className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
                              @{w.username}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                      <button
                        onClick={() => openEntries(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50"
                      >
                        <Users className="h-3.5 w-3.5" /> 参与名单
                      </button>
                      <button
                        onClick={() => openEdit(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50"
                      >
                        <Pencil className="h-3.5 w-3.5" /> 编辑
                      </button>
                      {item.status === 'approved' && (
                        <button
                          onClick={() => handleDraw(item)}
                          disabled={acting}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                            item.drawnAt ? 'bg-blue-600 hover:bg-blue-700' : 'bg-amber-500 hover:bg-amber-600'
                          }`}
                        >
                          {acting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : item.drawnAt ? <Shuffle className="h-3.5 w-3.5" /> : <Trophy className="h-3.5 w-3.5" />}
                          {item.drawnAt ? '重抽' : '立即开奖'}
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(item)}
                        disabled={acting}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> 删除
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 编辑弹窗 */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-[8vh]" onClick={() => setEditing(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">编辑抽奖 #{editing.id}</h2>
              <button onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">奖品名称 *</label>
                <input
                  type="text"
                  value={editForm.prize}
                  onChange={(e) => setEditForm({ ...editForm, prize: e.target.value })}
                  className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    开奖时间 {editing.drawnAt && <span className="text-xs font-normal text-gray-400">（已开奖不可改）</span>}
                  </label>
                  <input
                    type="datetime-local"
                    value={editForm.endsAt}
                    disabled={Boolean(editing.drawnAt)}
                    onChange={(e) => setEditForm({ ...editForm, endsAt: e.target.value })}
                    className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm disabled:bg-gray-100 disabled:text-gray-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">中奖人数 *</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={editForm.winnerCount}
                    onChange={(e) => setEditForm({ ...editForm, winnerCount: e.target.value })}
                    className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">活动说明</label>
                <textarea
                  rows={3}
                  value={editForm.content}
                  onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">活动状态</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-amber-500 focus:outline-none"
                >
                  <option value="approved">上架（前台可见、可参与）</option>
                  <option value="suspended">下架（前台不可见、不可参与）</option>
                  <option value="rejected">拒绝</option>
                  <option value="pending">待审核</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50">
                取消
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 参与名单弹窗 */}
      {entriesFor && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-[8vh]" onClick={() => setEntriesFor(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">参与名单 · {entriesFor.prize}</h2>
              <button onClick={() => setEntriesFor(null)} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-gray-500">共 {entries.length} 人参与</p>
            {entriesLoading ? (
              <div className="flex items-center justify-center py-10 text-gray-400">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 加载中...
              </div>
            ) : entries.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-400">还没有人参与</div>
            ) : (
              <ul className="max-h-[50vh] space-y-1.5 overflow-y-auto">
                {entries.map((e, i) => (
                  <li key={e.id} className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${e.isWinner ? 'border-amber-300 bg-amber-50' : 'border-gray-100 bg-gray-50/60'}`}>
                    <span className="flex items-center gap-2 font-medium text-gray-800">
                      <span className="w-6 text-right font-mono text-xs text-gray-400">{i + 1}.</span>
                      {e.isWinner && <Trophy className="h-3.5 w-3.5 text-amber-500" />}
                      @{e.user.username}
                    </span>
                    <span className="font-mono text-xs text-gray-400">{formatDate(e.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
