import PixelIcon from './PixelIcon.jsx'

export default function EmptyState({text}) {
  return (
    <div className="empty">
      <PixelIcon name="inbox" />
      {text}
    </div>
  )
}
