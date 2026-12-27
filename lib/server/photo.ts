import 'server-only'
import sharp from 'sharp'

export const MAX_UPLOAD_BYTES = 9 * 1024 * 1024

/**
 * Re-encodes an upload to a small WebP. Decoding proves it is a real picture, and re-encoding
 * drops everything else in the file, including the place and time a phone writes into photos.
 */
export async function preparePhoto(file: File): Promise<Buffer | null> {
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return null
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000, failOn: 'error' })
    const { format } = await image.metadata()
    if (!format || !['jpeg', 'png', 'webp'].includes(format)) return null
    return await image.rotate().resize(666, 840, { fit: 'cover', position: 'attention' }).webp({ quality: 80 }).toBuffer()
  } catch {
    return null
  }
}
