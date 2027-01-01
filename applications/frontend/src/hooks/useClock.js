import {useEffect, useState} from 'react'
import {formatHeaderClock} from '../utils/formatTime.js'

export function useClock() {
  const [clock, setClock] = useState(() => formatHeaderClock())
  useEffect(() => {
    const id = setInterval(() => setClock(formatHeaderClock()), 10000)
    return () => clearInterval(id)
  }, [])
  return clock
}
