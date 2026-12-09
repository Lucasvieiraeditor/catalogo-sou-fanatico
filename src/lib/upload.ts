import { supabase } from './supabase'
import { compressImage } from './compressImage'

export async function uploadImage(file: File, bucket: string, folder: string): Promise<string | null> {
  const compressed = await compressImage(file)
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`

  const { error } = await supabase.storage.from(bucket).upload(path, compressed, {
    cacheControl: '604800',
    upsert: false,
  })
  if (error) {
    console.error('Upload error:', error)
    return null
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}
