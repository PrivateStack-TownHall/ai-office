const eventClockFormat = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
})

export function formatHeaderClock(date = new Date()) {
  return date.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'}).replace('.', ':')
}

export function formatEventClock(timestamp) {
  return timestamp ? eventClockFormat.format(timestamp).replaceAll('.', ':') : '—'
}

export function formatFullDateTime(timestamp) {
  return timestamp ? new Date(timestamp).toLocaleString('id-ID') : 'Waktu tidak tercatat'
}
