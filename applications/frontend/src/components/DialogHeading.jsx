export default function DialogHeading({title, titleId, onClose, closeLabel = 'Tutup'}) {
  return (
    <div className="heading">
      <h2 id={titleId}>{title}</h2>
      <button type="button" className="close" aria-label={closeLabel} onClick={onClose}>×</button>
    </div>
  )
}
