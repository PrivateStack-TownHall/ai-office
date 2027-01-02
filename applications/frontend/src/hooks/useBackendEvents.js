import {useEffect, useRef} from 'react'
import {IS_LIVE} from '../constants/config.js'
import {fetchBackendTasks, fetchHealth} from '../services/taskService.js'

export function useBackendEvents({onWebTasks, onTelegramSnapshot, onProviders}) {
  const webRevisionRef = useRef(undefined)
  const onWebTasksRef = useRef(onWebTasks)
  const onTelegramRef = useRef(onTelegramSnapshot)
  const onProvidersRef = useRef(onProviders)
  onWebTasksRef.current = onWebTasks
  onTelegramRef.current = onTelegramSnapshot
  onProvidersRef.current = onProviders

  useEffect(() => {
    if (!IS_LIVE) return
    let cancelled = false
    let pollTimer = 0
    let sseConnected = false
    let source = null

    fetchHealth()
      .then(data => {
        if (!cancelled && data?.providers) onProvidersRef.current(data.providers)
      })
      .catch(() => {})

    async function pollFallback() {
      if (cancelled || sseConnected) return
      try {
        const data = await fetchBackendTasks(webRevisionRef.current)
        if (!cancelled && data.tasks && data.revision !== webRevisionRef.current) {
          webRevisionRef.current = data.revision
          onWebTasksRef.current(data.tasks)
        }
      } catch {}
      if (!cancelled && !sseConnected) {
        pollTimer = setTimeout(pollFallback, 1200)
      }
    }

    function handleEvent(event) {
      if (cancelled) return
      try {
        const data = JSON.parse(event.data)
        if (data.providers) onProvidersRef.current(data.providers)
        if (data.telegram) onTelegramRef.current(data.telegram)
        if (Array.isArray(data.tasks) && data.revision !== webRevisionRef.current) {
          webRevisionRef.current = data.revision
          onWebTasksRef.current(data.tasks)
        }
      } catch {}
    }

    if (typeof EventSource !== 'undefined') {
      source = new EventSource('/events')
      source.addEventListener('snapshot', handleEvent)
      source.addEventListener('update', handleEvent)
      source.onopen = () => {
        sseConnected = true
        clearTimeout(pollTimer)
      }
      source.onerror = () => {
        if (sseConnected) sseConnected = false
        clearTimeout(pollTimer)
        pollTimer = setTimeout(pollFallback, 1200)
      }
    } else {
      void pollFallback()
    }

    return () => {
      cancelled = true
      clearTimeout(pollTimer)
      source?.close()
    }
  }, [])
}
