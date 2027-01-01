export async function copyText(text, fallbackElement) {
  try {
    await navigator.clipboard.writeText(text)
    return 'Tersalin'
  } catch {
    if (fallbackElement) {
      const range = document.createRange()
      range.selectNodeContents(fallbackElement)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
    return 'Tekan Ctrl+C'
  }
}
