// Keep the ground visible even when the preview is wider than the painting.
export function drawBackdrop(c, image, focus = 0.5) {
  const { width, height } = c.canvas
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const w = width / scale
  const h = height / scale
  c.drawImage(image, (image.naturalWidth - w) * focus, image.naturalHeight - h, w, h, 0, 0, width, height)
}
