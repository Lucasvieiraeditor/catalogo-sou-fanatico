import { useState, useEffect, useRef } from 'react'

const PREFIX = 'sf_cache_'

export function useAdminCache<T>(key: string, fetcher: () => Promise<T[] | null>) {
  const cacheKey = PREFIX + key
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const [data, setData] = useState<T[]>(() => {
    try {
      const cached = sessionStorage.getItem(cacheKey)
      return cached ? JSON.parse(cached) : []
    } catch { return [] }
  })

  const [loading, setLoading] = useState(() => {
    try { return !sessionStorage.getItem(cacheKey) } catch { return true }
  })

  async function load() {
    const result = await fetcherRef.current()
    if (result) {
      setData(result)
      try { sessionStorage.setItem(cacheKey, JSON.stringify(result)) } catch {}
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [cacheKey])

  return { data, loading, reload: load }
}
