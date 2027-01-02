import {useEffect, useState} from 'react'

export function useFullscreen(targetRef) {
  const [active, setActive] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const onChange = () => setActive(document.fullscreenElement === targetRef.current)
    const onKey = event => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setExpanded(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('keydown', onKey)
    }
  }, [targetRef])

  async function toggle() {
    if (expanded) return setExpanded(false)
    if (active) return document.exitFullscreen()
    try {
      await targetRef.current.requestFullscreen()
    } catch {
      // Embedded browsers may only allow a viewport-sized focus view.
      setExpanded(true)
    }
  }

  return {active: active || expanded, toggle}
}
