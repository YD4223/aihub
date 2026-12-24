'use client'

import { useRef, useState } from 'react'

// 表单防机器人状态封装：蜜罐字段 + 时间戳 + Turnstile token
export function useFormGuard() {
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)
  const hpRef = useRef<HTMLInputElement | null>(null)
  const startedAtRef = useRef<number>(Date.now())

  // 打开表单/弹窗时调用，重新计时
  const markFormStart = () => {
    startedAtRef.current = Date.now()
  }

  // 组装防机器人字段（JSON body 用）
  const guardFields = () => ({
    _hp: hpRef.current?.value || '',
    _ts: startedAtRef.current,
    turnstileToken,
  })

  // 提交结束（成功或失败）后调用：清空 token 并重置验证框
  const resetGuard = () => {
    setTurnstileToken('')
    setTurnstileResetKey(k => k + 1)
    startedAtRef.current = Date.now()
  }

  return {
    hpRef,
    turnstileToken,
    setTurnstileToken,
    turnstileResetKey,
    guardFields,
    resetGuard,
    markFormStart,
  }
}
