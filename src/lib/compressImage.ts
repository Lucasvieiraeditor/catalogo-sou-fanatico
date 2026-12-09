const MAX_WIDTH = 1600
const QUALITY = 0.82

export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file

  const bitmap = await createImageBitmap(file)
  const scale = bitmap.width > MAX_WIDTH ? MAX_WIDTH / bitmap.width : 1
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)

  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()

  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: QUALITY })
  return new File(
    [blob],
    file.name.replace(/\.(jpg|jpeg|png|gif|bmp|tiff?)$/i, '.webp'),
    { type: 'image/webp' }
  )
}
