import {useEffect, useState} from 'react'

export function useFullscreen(targetRef) {
  const [active, setActive] = useState(Boolean(document.fullscreenElement))
  const enabled = Boolean(document.fullscreenEnabled)

  useEffect(() => {
    const onChange = () => setActive(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  function toggle() {
    if (document.fullscreenElement) document.exitFullscreen()
    else targetRef.current?.requestFullscreen()
  }

  return {enabled, active, toggle}
}
