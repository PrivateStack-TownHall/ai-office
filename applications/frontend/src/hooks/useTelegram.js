import {useCallback, useEffect, useRef, useState} from 'react'
import {IS_LIVE, TELEGRAM_POLL_MS} from '../constants/config.js'
import {telegramRequest} from '../services/telegramService.js'

export function useTelegram({onRemoteTasks}) {
  const [botState, setBotState] = useState({
    username: '',
    connected: false,
    link: null,
    warning: ''
  })
  const [botError, setBotError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const revisionRef = useRef(undefined)
  const submittingRef = useRef(false)
  const onRemoteTasksRef = useRef(onRemoteTasks)
  onRemoteTasksRef.current = onRemoteTasks

  const applyData = useCallback(data => {
    if (!data) return
    setBotState({
      username: data.username || '',
      connected: Boolean(data.connected),
      link: data.link || null,
      warning: data.warning || ''
    })
    setBotError(data.warning || '')
    if (!data.tasks || data.revision === revisionRef.current) return
    revisionRef.current = data.revision
    onRemoteTasksRef.current(data.tasks)
  }, [])

  useEffect(() => {
    if (!IS_LIVE) return
    let cancelled = false
    let timer = 0
    async function poll() {
      try {
        if (!submittingRef.current) {
          const data = await telegramRequest('status', revisionRef.current)
          if (!cancelled) applyData(data)
        }
      } catch {
        if (!cancelled) setBotError('Koneksi ke server AI Office terputus.')
      } finally {
        if (!cancelled) timer = setTimeout(poll, TELEGRAM_POLL_MS)
      }
    }
    void poll()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [applyData])

  const submitToken = useCallback(async (token, replace) => {
    submittingRef.current = true
    setSubmitting(true)
    setBotError('Memeriksa bot…')
    try {
      const data = await telegramRequest(replace ? 'replace' : 'connect', revisionRef.current, {token: token.trim()})
      applyData(data)
      return true
    } catch (error) {
      setBotError(error.message)
      return false
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }, [applyData])

  const renewLink = useCallback(async () => {
    try {
      const data = await telegramRequest('renew', revisionRef.current)
      applyData(data)
    } catch {
      setBotError('Tautan gagal diperbarui.')
    }
  }, [applyData])

  return {botState, botError, submitting, submitToken, renewLink, applyExternalStatus: applyData}
}
