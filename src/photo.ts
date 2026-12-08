async function resize(file: File, max: number, quality: number): Promise<string> {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  return canvas.toDataURL('image/jpeg', quality)
}

/** Photo (~150 Ko) et miniature (~20 Ko) compressées pour tenir dans l'offre gratuite. */
export async function compressPhoto(file: File) {
  const [photo, thumb] = await Promise.all([resize(file, 1280, 0.72), resize(file, 360, 0.6)])
  return { photo, thumb }
}
