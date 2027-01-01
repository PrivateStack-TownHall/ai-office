import {useEffect, useRef} from 'react'
import {drawIcon} from '../constants/icons.js'

export default function PixelIcon({name, className, ...props}) {
  const ref = useRef(null)
  useEffect(() => {
    drawIcon(ref.current, name)
  }, [name])
  return <canvas ref={ref} className={className} {...props} />
}
