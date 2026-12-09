import { useEffect, useState, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Product, StoreConfig } from '../lib/types'
import { Search, ShieldCheck, Star, Check, Clock, Menu, X, ChevronRight, ChevronDown } from 'lucide-react'

const CATEGORIES = [
  { key: 'Nacional', label: 'Times Nacionais', expandable: true },
  { key: 'Internacional', label: 'Times Internacionais', expandable: true },
  { key: 'Seleção', label: 'Seleções', expandable: true },
  { key: 'Feminina', label: 'Femininas', expandable: false },
  { key: 'Infantil', label: 'Infantil', expandable: false },
  { key: 'Retrô', label: 'Retrô', expandable: false },
]

export default function Catalog() {
  const [products, setProducts] = useState<Product[]>([])
  const [config, setConfig] = useState<StoreConfig | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = { category: searchParams.get('cat') || undefined, team: searchParams.get('team') || undefined }
  const setFilter = (f: { category?: string; team?: string }) => {
    const params = new URLSearchParams()
    if (f.category) params.set('cat', f.category)
    if (f.team) params.set('team', f.team)
    setSearchParams(params, { replace: true })
  }
  const [search, setSearch] = useState('')
  const [sizeFilter, setSizeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | 'pronta' | 'importacao'>('')
  const [bannerIdx, setBannerIdx] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    const productsKey = 'sf_cache_catalog_products'
    const configKey = 'sf_cache_catalog_config'

    // Stale-while-revalidate: show cached data instantly, refresh in background
    try {
      const cachedProducts = sessionStorage.getItem(productsKey)
      if (cachedProducts) setProducts(JSON.parse(cachedProducts))
      const cachedConfig = sessionStorage.getItem(configKey)
      if (cachedConfig) setConfig(JSON.parse(cachedConfig))
    } catch {}

    supabase.from('products')
      .select('id,team,name,price,old_price,image_url,sizes,size_stock,in_stock,is_new,category')
      .eq('active', true).order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          setProducts(data as unknown as Product[])
          try { sessionStorage.setItem(productsKey, JSON.stringify(data)) } catch {}
        }
      })
    supabase.from('store_config')
      .select('id,store_name,owner_name,whatsapp,tagline,profile_image,banner_images,sales_count')
      .single()
      .then(({ data }) => {
        if (data) {
          setConfig(data as unknown as StoreConfig)
          try { sessionStorage.setItem(configKey, JSON.stringify(data)) } catch {}
        }
      })
  }, [])

  const banners = config?.banner_images?.length ? config.banner_images : ['/banner.jpeg']

  useEffect(() => {
    if (banners.length <= 1) return
    intervalRef.current = setInterval(() => setBannerIdx(i => (i + 1) % banners.length), 3500)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [banners.length])

  if (!config) return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-gold border-t-transparent rounded-full animate-spin" />
    </div>
  )

  const teamsByCategory = (cat: string) =>
    [...new Set(products.filter(p => p.category === cat).map(p => p.team))].sort()

  const allSizes = [...new Set(products.flatMap(p => p.sizes))].sort((a, b) => {
    const order = ['PP', 'P', 'M', 'G', 'GG', 'XG', '2XL', '3XL']
    return (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b))
  })

  const filtered = products.filter(p => {
    if (filter.team && p.team !== filter.team) return false
    if (filter.category && !filter.team && p.category !== filter.category) return false
    if (search && !p.name.toLowerCase().includes(search.toLowerCase()) && !p.team.toLowerCase().includes(search.toLowerCase())) return false
    if (sizeFilter && !p.sizes.includes(sizeFilter)) return false
    if (statusFilter === 'pronta') {
      const hasStock = p.size_stock ? Object.entries(p.size_stock).some(([s, v]) => v.qty > 0 && (!sizeFilter || s === sizeFilter)) : p.in_stock
      if (!hasStock) return false
    }
    if (statusFilter === 'importacao') {
      const allOut = p.size_stock ? Object.entries(p.size_stock).every(([s, v]) => !sizeFilter || s !== sizeFilter || v.qty === 0) : !p.in_stock
      if (!allOut) return false
    }
    return true
  }).sort((a, b) => (b.is_new ? 1 : 0) - (a.is_new ? 1 : 0))

  const whatsappUrl = config ? `https://wa.me/${config.whatsapp}` : '#'
  const salesCount = config?.sales_count || 150

  function selectCategory(cat: string) {
    setFilter({ category: cat })
    setMenuOpen(false)
    setExpanded(null)
  }

  function selectTeam(category: string, team: string) {
    setFilter({ category, team })
    setMenuOpen(false)
    setExpanded(null)
  }

  function goHome() {
    setFilter({})
    setMenuOpen(false)
    setExpanded(null)
  }

  const filterLabel = filter.team || (filter.category ? CATEGORIES.find(c => c.key === filter.category)?.label : null)

  return (
    <>
      {/* === HAMBURGER FIXO (fora do overflow container) === */}
      <button onClick={() => setMenuOpen(true)}
        className="fixed top-3 right-3 z-50 w-10 h-10 rounded-full bg-bg/70 backdrop-blur-sm flex items-center justify-center text-text hover:bg-bg/90 transition-colors">
        <Menu className="w-5 h-5" />
      </button>

    <div className="min-h-screen bg-bg flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-bg flex flex-col relative pb-[72px]">

        {/* === HEADER COM BANNER === */}
        <section className="relative">
          <div className="h-[140px] w-full relative overflow-hidden bg-card">
            {banners.length > 0 ? banners.map((url, i) => (
              <img key={i} src={url} alt=""
                loading="eager" decoding="sync" fetchPriority="high"
                className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700"
                style={{ opacity: i === bannerIdx ? 1 : 0 }} />
            )) : (
              <div className="w-full h-full flex items-center justify-center"
                style={{ backgroundImage: 'radial-gradient(circle at center, #242424 0%, #1A1A1A 100%)' }}>
                <h1 className="font-black text-[28px] tracking-wider text-gold/30 uppercase">{config?.store_name || 'SOU FANÁTICO'}</h1>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-bg/90 via-bg/30 to-transparent" />

            {banners.length > 1 && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                {banners.map((_, i) => (
                  <span key={i} className={`w-1.5 h-1.5 rounded-full transition-all ${i === bannerIdx ? 'bg-gold w-4' : 'bg-white/40'}`} />
                ))}
              </div>
            )}
          </div>

          <div className="absolute left-1/2 -translate-x-1/2 -bottom-[66px] z-10">
            <div className="w-[140px] h-[140px] rounded-full p-[3px] bg-bg shadow-[0_4px_16px_rgba(0,0,0,0.7)]">
              <div className="w-full h-full rounded-full border-[2.5px] border-gold overflow-hidden bg-card">
                <img
                  src={config?.profile_image || '/diego.jpeg'}
                  alt={config?.owner_name || 'Diego'}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* === PERFIL === */}
        <section className="px-5 text-center mt-[78px]">
          <h2 className="font-bold text-[20px] text-text tracking-tight leading-tight">
            {config?.store_name || 'SOU FANÁTICO'}
          </h2>
          <div className="flex items-center justify-center gap-1.5 mt-1">
            <Check className="w-3 h-3 text-gold" />
            <span className="font-medium text-[13px] text-muted">{config?.owner_name || 'Diego'}</span>
          </div>
          <p className="italic text-[12px] text-muted/80 mt-1">
            "{config?.tagline || 'Aqui seu manto é sagrado!'}"
          </p>

          <div className="flex items-center justify-center gap-2 mt-2.5">
            <span className="bg-elevated border border-gold/60 text-gold font-medium text-[10px] px-3 py-[5px] rounded-full">
              Premium 1.1
            </span>
          </div>

          <div className="flex items-center justify-center gap-6 mt-4">
            <div className="flex flex-col items-center">
              <span className="font-bold text-[20px] text-gold leading-none">+{salesCount}</span>
              <span className="text-[10px] text-muted mt-1">vendidas</span>
            </div>
            <div className="w-px h-8 bg-border/60" />
            <div className="flex flex-col items-center">
              <span className="font-bold text-[14px] text-gold leading-none">🚚</span>
              <span className="text-[10px] text-muted mt-1">Entregamos em</span>
              <span className="text-[9px] text-muted">toda região</span>
            </div>
            <div className="w-px h-8 bg-border/60" />
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-0.5">
                <Star className="w-3 h-3 text-gold fill-gold" />
                <span className="font-bold text-[20px] text-gold leading-none">4.9</span>
              </div>
              <span className="text-[10px] text-muted mt-1">avaliação</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 mt-4 py-3 border-y border-border/40">
            <ShieldCheck className="w-4 h-4 text-stock shrink-0" />
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span>Envio Brasil</span>
              <span className="text-border/60">•</span>
              <span>Fotos reais</span>
              <span className="text-border/60">•</span>
              <span>Atendimento direto</span>
            </div>
          </div>
        </section>

        {/* === BUSCA + FILTRO ATIVO === */}
        <section className="px-4 mt-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-[16px] h-[16px] text-muted pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por time ou camisa..."
              className="w-full h-[42px] pl-9 pr-3 rounded-xl bg-card border border-border text-text placeholder-muted text-[16px] focus:outline-none focus:border-gold transition-colors"
            />
          </div>

          {filterLabel && (
            <div className="mt-2 flex items-center gap-2">
              <span className="bg-gold/15 border border-gold/40 text-gold font-medium text-[12px] px-3 py-[5px] rounded-full flex items-center gap-1.5">
                {filterLabel}
                <button onClick={goHome} className="hover:text-text transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </span>
            </div>
          )}

          {/* Filtros visíveis: tamanho */}
          <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[11px] text-muted font-medium shrink-0 self-center mr-0.5">Tamanho:</span>
            {allSizes.map(s => (
              <button key={s} onClick={() => setSizeFilter(sizeFilter === s ? '' : s)}
                className={`shrink-0 px-3 py-[5px] rounded-full text-[11px] font-bold transition-colors ${
                  sizeFilter === s ? 'bg-gold text-bg' : 'bg-elevated border border-border text-text'
                }`}>
                {s}
              </button>
            ))}
          </div>

          {/* Filtros visíveis: status */}
          <div className="mt-2 flex gap-1.5">
            <span className="text-[11px] text-muted font-medium shrink-0 self-center mr-0.5">Status:</span>
            <button onClick={() => setStatusFilter(statusFilter === 'pronta' ? '' : 'pronta')}
              className={`px-3 py-[5px] rounded-full text-[11px] font-bold transition-colors ${
                statusFilter === 'pronta' ? 'bg-stock text-bg' : 'bg-elevated border border-border text-text'
              }`}>
              Pronta Entrega
            </button>
            <button onClick={() => setStatusFilter(statusFilter === 'importacao' ? '' : 'importacao')}
              className={`px-3 py-[5px] rounded-full text-[11px] font-bold transition-colors ${
                statusFilter === 'importacao' ? 'bg-order text-bg' : 'bg-elevated border border-border text-text'
              }`}>
              Importação
            </button>
          </div>

          <p className="text-[11px] text-muted mt-2">{filtered.length} camisas encontradas</p>
        </section>

        {/* === GRID DE PRODUTOS === */}
        <section className="px-4 mt-3 flex-1">
          <div className="grid grid-cols-2 gap-2.5">
            {filtered.map(p => (
              <Link key={p.id} to={`/produto/${p.id}`}
                className="bg-card rounded-xl overflow-hidden border border-border flex flex-col hover:border-gold/40 transition-colors">
                <div className="relative w-full aspect-square bg-elevated overflow-hidden">
                  <img src={p.image_url || 'https://via.placeholder.com/200x200/242424/999999?text=Camisa'} alt={p.name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                  {p.is_new && (
                    <span className="absolute top-0 right-0 bg-gold text-bg font-bold text-[9px] px-2 py-[3px] rounded-bl-lg tracking-wider">NOVO</span>
                  )}
                </div>
                <div className="p-[10px_11px_11px] flex flex-col flex-1">
                  <span className="text-[9px] font-bold text-gold tracking-[1px] uppercase">{p.team}</span>
                  <h2 className="text-[13px] font-bold text-text mt-0.5 leading-tight truncate">{p.name}</h2>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="text-[16px] font-bold text-gold leading-none">R$ {p.price}</span>
                    {p.old_price && <span className="text-[11px] text-muted line-through leading-none">R$ {p.old_price}</span>}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                    {p.sizes.map(s => (
                      <span key={s} className="bg-elevated text-text font-medium text-[9px] px-1.5 py-[2px] rounded">{s}</span>
                    ))}
                  </div>
                  <div className="mt-1.5">
                    {(() => {
                      const hasStock = p.size_stock ? Object.values(p.size_stock).some(s => s.qty > 0) : p.in_stock
                      return hasStock ? (
                        <span className="inline-flex items-center gap-1 border border-stock text-stock font-medium text-[9px] px-2 py-[3px] rounded">
                          <Check className="w-2.5 h-2.5" /> Pronta entrega
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 border border-order text-order font-medium text-[9px] px-2 py-[3px] rounded">
                          <Clock className="w-2.5 h-2.5" /> Sob encomenda
                        </span>
                      )
                    })()}
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="text-center text-muted text-[14px] mt-8">Nenhuma camisa encontrada.</p>
          )}
        </section>

        {/* === FOOTER WHATSAPP === */}
        <footer className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pointer-events-none">
          <div className="w-full max-w-[430px] bg-card/95 backdrop-blur-sm border-t border-border px-4 py-2.5 pointer-events-auto">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"
              className="w-full h-11 bg-whatsapp hover:brightness-110 text-white font-bold text-[14px] rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.99] shadow-[0_-2px_12px_rgba(0,0,0,0.3)]">
              <WhatsAppIcon />
              <span>Falar com {config?.owner_name || 'Diego'}</span>
            </a>
          </div>
        </footer>

      </div>
    </div>

    {/* === MENU DRAWER (fora do overflow container) === */}
    {menuOpen && (
      <div className="fixed inset-0 z-[60] flex justify-center">
        <div className="w-full max-w-[430px] relative">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setMenuOpen(false); setExpanded(null) }} />
          <div className="absolute top-0 left-0 w-[80%] max-w-[320px] h-full bg-card animate-slide-in overflow-y-auto">
            <div className="bg-gold/90 px-4 py-4 flex items-center justify-between">
              <h2 className="font-bold text-[18px] text-bg">{config?.store_name || 'SOU FANÁTICO'}</h2>
              <button onClick={() => { setMenuOpen(false); setExpanded(null) }}
                className="w-8 h-8 rounded-full bg-bg/20 flex items-center justify-center text-bg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="py-2">
              <button onClick={goHome}
                className={`w-full px-5 py-3.5 text-left text-[15px] font-medium transition-colors ${
                  !filter.category ? 'text-gold bg-gold/10' : 'text-text hover:bg-elevated'
                }`}>
                Início
              </button>
              <div className="h-px bg-border/30 mx-4" />
              {CATEGORIES.map(cat => {
                const teams = teamsByCategory(cat.key)
                const isExpanded = expanded === cat.key
                return (
                  <div key={cat.key}>
                    <button
                      onClick={() => {
                        if (cat.expandable && teams.length > 0) {
                          setExpanded(isExpanded ? null : cat.key)
                        } else {
                          selectCategory(cat.key)
                        }
                      }}
                      className={`w-full px-5 py-3.5 flex items-center justify-between text-[15px] font-medium transition-colors ${
                        filter.category === cat.key && !filter.team ? 'text-gold bg-gold/10' : 'text-text hover:bg-elevated'
                      }`}>
                      <span>{cat.label}</span>
                      {cat.expandable && teams.length > 0 && (
                        isExpanded ? <ChevronDown className="w-4 h-4 text-muted" /> : <ChevronRight className="w-4 h-4 text-muted" />
                      )}
                    </button>
                    {isExpanded && (
                      <button onClick={() => selectCategory(cat.key)}
                        className={`w-full px-8 py-2.5 text-left text-[13px] transition-colors ${
                          filter.category === cat.key && !filter.team ? 'text-gold font-medium bg-gold/10' : 'text-gold hover:bg-elevated'
                        }`}>
                        Ver todos ({products.filter(p => p.category === cat.key).length})
                      </button>
                    )}
                    {isExpanded && teams.map(team => (
                      <button key={team} onClick={() => selectTeam(cat.key, team)}
                        className={`w-full px-8 py-2.5 text-left text-[14px] transition-colors ${
                          filter.team === team ? 'text-gold bg-gold/10 font-medium' : 'text-muted hover:text-text hover:bg-elevated'
                        }`}>
                        {team}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  )
}

function WhatsAppIcon() {
  return (
    <svg className="w-[18px] h-[18px] fill-current" viewBox="0 0 24 24">
      <path d="M12.031 2C6.502 2 2.012 6.486 2.012 12.008c0 1.838.498 3.567 1.365 5.061L2 22l5.086-1.334a9.96 9.96 0 004.945 1.303h.004c5.526 0 10.016-4.488 10.016-10.01 0-2.673-1.04-5.184-2.934-7.076C17.218 3.04 14.707 2 12.031 2zm5.82 14.184c-.244.686-1.218 1.29-1.748 1.332-.486.038-1.121.054-3.606-.976-2.115-.877-3.486-3.041-3.593-3.181-.104-.143-.85-1.134-.85-2.164 0-1.028.536-1.536.728-1.745.19-.208.416-.26.554-.26.139 0 .278.001.399.007.128.006.3.04.467.442.174.417.592 1.442.645 1.547.052.104.087.226.017.365-.07.139-.104.226-.208.347-.104.122-.22.27-.313.365-.104.104-.213.218-.092.427.122.208.541.894 1.161 1.448.799.713 1.472.934 1.681 1.038.209.104.331.087.452-.052.122-.139.521-.608.66-.817.139-.209.278-.174.469-.104.191.07 1.218.574 1.427.678.209.104.348.156.399.243.053.087.053.504-.191 1.19z" />
    </svg>
  )
}
