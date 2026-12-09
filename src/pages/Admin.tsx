import { useEffect, useState, useRef } from 'react'
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { uploadImage } from '../lib/upload'
import type { Product, Order, StoreConfig } from '../lib/types'
import { LayoutDashboard, Package, ShoppingCart, LogOut, Plus, Pencil, Trash2, TrendingUp, DollarSign, Archive, Calendar, Image, Settings, Upload, X, BarChart3, Save } from 'lucide-react'

export default function Admin() {
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate('/admin/login')
    })
  }, [navigate])

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/admin/login')
  }

  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-40 bg-card border-b border-border h-14 px-4 flex items-center justify-between">
        <h1 className="font-bold text-[17px] text-gold">Painel Admin</h1>
        <button onClick={handleLogout} className="text-muted hover:text-danger transition-colors">
          <LogOut className="w-5 h-5" />
        </button>
      </header>
      <nav className="bg-card border-b border-border px-4 flex gap-1 overflow-x-auto no-scrollbar">
        {[
          { to: '/admin', end: true, icon: LayoutDashboard, label: 'Dashboard' },
          { to: '/admin/produtos', icon: Package, label: 'Produtos' },
          { to: '/admin/pedidos', icon: ShoppingCart, label: 'Pedidos' },
          { to: '/admin/relatorios', icon: BarChart3, label: 'Relatórios' },
          { to: '/admin/banners', icon: Image, label: 'Banners' },
          { to: '/admin/config', icon: Settings, label: 'Config' },
        ].map(({ to, end, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium border-b-2 transition-colors shrink-0 ${
              isActive ? 'border-gold text-gold' : 'border-transparent text-muted hover:text-text'
            }`}>
            <Icon className="w-4 h-4" />
            {label}
          </NavLink>
        ))}
      </nav>
      <main className="p-4 max-w-[800px] mx-auto">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="produtos" element={<ProductsManager />} />
          <Route path="pedidos" element={<OrdersManager />} />
          <Route path="relatorios" element={<Reports />} />
          <Route path="banners" element={<BannersManager />} />
          <Route path="config" element={<ConfigManager />} />
        </Routes>
      </main>
    </div>
  )
}

function Dashboard() {
  const [orders, setOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [opCosts, setOpCosts] = useState<number | null>(null)
  const [loadingDash, setLoadingDash] = useState(true)

  useEffect(() => {
    let done = 0
    const check = () => { done++; if (done >= 3) setLoadingDash(false) }

    supabase.from('orders')
      .select('id,price,cost_price,sold_at,created_at')
      .eq('status', 'vendido')
      .then(({ data }) => { if (data) setOrders(data as unknown as Order[]); check() })
    supabase.from('products')
      .select('id,size_stock,stock_quantity')
      .then(({ data }) => { if (data) setProducts(data as unknown as Product[]); check() })
    const now = new Date()
    supabase.from('operational_costs_diego').select('*')
      .eq('month', now.getMonth()).eq('year', now.getFullYear()).single()
      .then(({ data }) => {
        if (data) setOpCosts((data.anuncios || 0) + (data.frete || 0) + (data.caixas || 0) + (data.adesivo || 0))
        else setOpCosts(0)
        check()
      })
  }, [])

  const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const soldOrders = orders.filter(o => new Date(o.sold_at || o.created_at) >= firstDay)
  const monthlyRevenue = soldOrders.reduce((sum, o) => sum + (o.price || 0), 0)
  const monthlyCost = soldOrders.reduce((sum, o) => sum + (o.cost_price || 0), 0)
  const monthlyProfit = monthlyRevenue - monthlyCost - (opCosts || 0)
  const avgMargin = monthlyRevenue > 0 ? ((monthlyProfit / monthlyRevenue) * 100) : 0
  const totalStock = products.reduce((sum, p) => {
    if (p.size_stock) return sum + Object.values(p.size_stock).reduce((s, v: any) => s + (v.qty || 0), 0)
    return sum + (p.stock_quantity || 0)
  }, 0)

  const cards = [
    { icon: DollarSign, label: 'Lucro do Mês', value: `R$ ${monthlyProfit.toFixed(2).replace('.', ',')}`, color: 'text-stock' },
    { icon: TrendingUp, label: 'Margem Média', value: `${avgMargin.toFixed(1)}%`, color: 'text-gold' },
    { icon: Archive, label: 'Estoque Total', value: `${totalStock} peças`, color: 'text-text' },
    { icon: Calendar, label: 'Vendas do Mês', value: `${soldOrders.length}`, color: 'text-order' },
  ]

  if (loadingDash) return (
    <div className="flex items-center justify-center py-12">
      <div className="w-6 h-6 border-2 border-gold border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map(c => (
        <div key={c.label} className="bg-card border border-border rounded-xl p-4">
          <c.icon className={`w-5 h-5 ${c.color} mb-2`} />
          <p className="text-[11px] text-muted uppercase tracking-wide">{c.label}</p>
          <p className={`font-bold text-[20px] ${c.color} mt-0.5`}>{c.value}</p>
        </div>
      ))}
    </div>
  )
}

function Reports() {
  const [orders, setOrders] = useState<Order[]>([])
  const now = new Date()
  const currentMonth = now.getMonth()
  const currentYear = now.getFullYear()
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [costs, setCosts] = useState({ anuncios: 0, frete: 0, caixas: 0, adesivo: 0 })
  const [costsSaved, setCostsSaved] = useState(false)

  const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

  useEffect(() => {
    supabase.from('orders')
      .select('id,product_name,size,customer_name,price,cost_price,status,sold_at,created_at')
      .order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setOrders(data as unknown as Order[]) })
  }, [])

  useEffect(() => {
    supabase.from('operational_costs_diego').select('*')
      .eq('month', selectedMonth).eq('year', currentYear).single()
      .then(({ data }) => {
        if (data) setCosts({ anuncios: data.anuncios || 0, frete: data.frete || 0, caixas: data.caixas || 0, adesivo: data.adesivo || 0 })
        else setCosts({ anuncios: 0, frete: 0, caixas: 0, adesivo: 0 })
      })
    setCostsSaved(false)
  }, [selectedMonth, currentYear])

  async function saveCosts() {
    const { data: existing } = await supabase.from('operational_costs_diego').select('id')
      .eq('month', selectedMonth).eq('year', currentYear).single()
    if (existing) {
      await supabase.from('operational_costs_diego').update(costs).eq('id', existing.id)
    } else {
      await supabase.from('operational_costs_diego').insert({ month: selectedMonth, year: currentYear, ...costs })
    }
    setCostsSaved(true)
    setTimeout(() => setCostsSaved(false), 2000)
  }

  const soldOrders = orders.filter(o => {
    if (o.status !== 'vendido') return false
    const d = new Date(o.sold_at || o.created_at)
    return d.getMonth() === selectedMonth && d.getFullYear() === currentYear
  })
  const totalRevenue = soldOrders.reduce((sum, o) => sum + (o.price || 0), 0)
  const totalProductCost = soldOrders.reduce((sum, o) => sum + (o.cost_price || 0), 0)
  const totalOpCosts = (costs.anuncios || 0) + (costs.frete || 0) + (costs.caixas || 0) + (costs.adesivo || 0)
  const totalProfit = totalRevenue - totalProductCost - totalOpCosts
  const avgMargin = totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100) : 0

  const costFields = [
    { key: 'anuncios' as const, label: 'Anúncios' },
    { key: 'frete' as const, label: 'Frete' },
    { key: 'caixas' as const, label: 'Caixas' },
    { key: 'adesivo' as const, label: 'Adesivo' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {monthNames.slice(0, currentMonth + 1).map((name, i) => (
          <button key={i} onClick={() => setSelectedMonth(i)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-bold transition-colors ${selectedMonth === i ? 'bg-gold text-bg' : 'bg-elevated text-muted border border-border'}`}>
            {name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card border border-border rounded-xl p-4">
          <DollarSign className="w-5 h-5 text-stock mb-2" />
          <p className="text-[11px] text-muted uppercase tracking-wide">Lucro</p>
          <p className="font-bold text-[20px] text-stock mt-0.5">R$ {totalProfit.toFixed(2).replace('.', ',')}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <TrendingUp className="w-5 h-5 text-gold mb-2" />
          <p className="text-[11px] text-muted uppercase tracking-wide">Margem Média</p>
          <p className="font-bold text-[20px] text-gold mt-0.5">{avgMargin.toFixed(1)}%</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <Calendar className="w-5 h-5 text-order mb-2" />
          <p className="text-[11px] text-muted uppercase tracking-wide">Vendas</p>
          <p className="font-bold text-[20px] text-order mt-0.5">{soldOrders.length}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <DollarSign className="w-5 h-5 text-gold mb-2" />
          <p className="text-[11px] text-muted uppercase tracking-wide">Faturamento</p>
          <p className="font-bold text-[20px] text-gold mt-0.5">R$ {totalRevenue.toFixed(2).replace('.', ',')}</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <p className="font-bold text-[13px] text-text">Custos Operacionais — {monthNames[selectedMonth]}</p>
        <div className="grid grid-cols-2 gap-3">
          {costFields.map(({ key, label }) => (
            <div key={key}>
              <p className="text-[11px] text-muted mb-1">{label}</p>
              <div className="flex items-center gap-1 bg-elevated border border-border rounded-lg px-3 py-2">
                <span className="text-[12px] text-muted">R$</span>
                <input type="number" min="0" step="0.01" value={costs[key] || ''}
                  onChange={e => setCosts(prev => ({ ...prev, [key]: parseFloat(e.target.value) || 0 }))}
                  placeholder="0,00"
                  className="bg-transparent text-[14px] text-text font-bold w-full outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-border/50">
          <div>
            <p className="text-[11px] text-muted">Total custos</p>
            <p className="font-bold text-[16px] text-danger">R$ {totalOpCosts.toFixed(2).replace('.', ',')}</p>
          </div>
          <button onClick={saveCosts}
            className="flex items-center gap-1.5 px-4 py-2 bg-gold text-bg font-bold text-[12px] rounded-lg hover:brightness-110 transition-all">
            <Save className="w-4 h-4" />
            {costsSaved ? 'Salvo!' : 'Salvar'}
          </button>
        </div>
      </div>

      {soldOrders.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-2">
          <p className="font-bold text-[13px] text-text">Vendas realizadas</p>
          {soldOrders.map(o => (
            <div key={o.id} className="flex justify-between items-center py-2 border-b border-border/50 last:border-0">
              <div>
                <p className="text-[13px] text-text font-medium">{o.product_name}</p>
                <p className="text-[11px] text-muted">Tam: {o.size}{o.customer_name ? ` | ${o.customer_name}` : ''} • {new Date(o.sold_at || o.created_at).toLocaleDateString('pt-BR')}</p>
              </div>
              <div className="text-right">
                <p className="text-[13px] text-gold font-bold">R$ {o.price}</p>
                <p className="text-[11px] text-stock">Lucro: R$ {((o.price || 0) - (o.cost_price || 0)).toFixed(2)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Helper: default size_stock from sizes array
function defaultSizeStock(sizes: string[]): Record<string, { qty: number; delivery: string | null }> {
  const obj: Record<string, { qty: number; delivery: string | null }> = {}
  sizes.forEach(s => { obj[s] = { qty: 0, delivery: null } })
  return obj
}

function ProductsManager() {
  const [products, setProducts] = useState<Product[]>([])
  const [editing, setEditing] = useState<Partial<Product> | null>(null)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const extraFilesRef = useRef<HTMLInputElement>(null)

  useEffect(() => { load() }, [])

  async function load() {
    const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false })
    if (data) {
      const allSizes = ['P', 'M', 'G', 'GG', '2XL', '3XL']
      for (const p of data) {
        if (!p.sizes.includes('2XL') || !p.sizes.includes('3XL')) {
          const newStock: Record<string, { qty: number; delivery: string | null }> = {}
          allSizes.forEach(s => { newStock[s] = p.size_stock?.[s] || { qty: 0, delivery: null } })
          await supabase.from('products').update({ sizes: allSizes, size_stock: newStock }).eq('id', p.id)
          p.sizes = allSizes
          p.size_stock = newStock
        }
      }
      setProducts(data)
    }
  }

  async function handleMainImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const url = await uploadImage(file, 'images', 'products')
    if (url) setEditing(prev => prev ? { ...prev, image_url: url } : null)
    setUploading(false)
  }

  async function handleExtraImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files) return
    setUploading(true)
    const urls: string[] = []
    for (const file of Array.from(files)) {
      const url = await uploadImage(file, 'images', 'products')
      if (url) urls.push(url)
    }
    setEditing(prev => prev ? { ...prev, images: [...(prev.images || []), ...urls] } : null)
    setUploading(false)
  }

  function removeExtraImage(idx: number) {
    setEditing(prev => {
      if (!prev) return null
      const imgs = [...(prev.images || [])]
      imgs.splice(idx, 1)
      return { ...prev, images: imgs }
    })
  }

  function updateSizeStock(size: string, field: 'qty' | 'delivery', value: string) {
    setEditing(prev => {
      if (!prev) return null
      const stock = { ...(prev.size_stock || defaultSizeStock(prev.sizes || ['P', 'M', 'G', 'GG', '2XL', '3XL'])) }
      if (!stock[size]) stock[size] = { qty: 0, delivery: null }
      if (field === 'qty') stock[size] = { ...stock[size], qty: Number(value) || 0 }
      else stock[size] = { ...stock[size], delivery: value || null }
      return { ...prev, size_stock: stock }
    })
  }

  async function save() {
    if (!editing) return
    setLoading(true)
    const sizeStock = editing.size_stock || defaultSizeStock(editing.sizes || ['P', 'M', 'G', 'GG', '2XL', '3XL'])
    const totalQty = Object.values(sizeStock).reduce((sum, s) => sum + s.qty, 0)
    const anyInStock = Object.values(sizeStock).some(s => s.qty > 0)

    const payload = {
      team: editing.team || '',
      name: editing.name || '',
      season: editing.season || '2024/25',
      type: editing.type || 'Camisa',
      quality: editing.quality || 'Premium 1.1',
      material: editing.material || 'Poliéster',
      category: editing.category || 'Nacional',
      price: Number(editing.price) || 0,
      old_price: editing.old_price ? Number(editing.old_price) : null,
      cost_price: Number(editing.cost_price) || 0,
      image_url: editing.image_url || '',
      images: editing.images || [],
      sizes: editing.sizes || ['P', 'M', 'G', 'GG', '2XL', '3XL'],
      size_stock: sizeStock,
      in_stock: anyInStock,
      stock_quantity: totalQty,
      delivery_date: editing.delivery_date || null,
      is_new: editing.is_new ?? false,
      active: editing.active ?? true,
    }

    if (editing.id) {
      await supabase.from('products').update(payload).eq('id', editing.id)
    } else {
      await supabase.from('products').insert(payload)
    }
    setEditing(null)
    setLoading(false)
    load()
  }

  async function remove(id: string) {
    if (!confirm('Excluir este produto?')) return
    await supabase.from('products').delete().eq('id', id)
    load()
  }

  function startEditing(p?: Product) {
    const allSizes = ['P', 'M', 'G', 'GG', '2XL', '3XL']
    if (p) {
      const mergedSizes = [...new Set([...p.sizes, ...allSizes])]
      const orderedSizes = allSizes.filter(s => mergedSizes.includes(s))
      const existingStock = p.size_stock || {}
      const sizeStock = defaultSizeStock(orderedSizes)
      Object.entries(existingStock).forEach(([k, v]) => { sizeStock[k] = v })
      setEditing({ ...p, sizes: orderedSizes, size_stock: sizeStock })
    } else {
      const sizes = ['P', 'M', 'G', 'GG', '2XL', '3XL']
      setEditing({ sizes, size_stock: defaultSizeStock(sizes), active: true, is_new: false, category: 'Nacional' })
    }
  }

  if (editing) {
    const sizes = editing.sizes || ['P', 'M', 'G', 'GG']
    const sizeStock = editing.size_stock || defaultSizeStock(sizes)

    return (
      <div className="space-y-3">
        <h2 className="font-bold text-[17px] text-text">{editing.id ? 'Editar' : 'Novo'} Produto</h2>
        {([
          ['team', 'Time (ex: Palmeiras)', 'text'],
          ['name', 'Nome da Camisa', 'text'],
          ['season', 'Temporada', 'text'],
          ['type', 'Tipo (ex: Manto 1)', 'text'],
          ['quality', 'Qualidade', 'text'],
          ['material', 'Material', 'text'],
          ['price', 'Preço de Venda', 'number'],
          ['old_price', 'Preço Antigo (opcional)', 'number'],
          ['cost_price', 'Preço de Custo', 'number'],
        ] as const).map(([key, label, type]) => (
          <div key={key}>
            <label className="text-[12px] text-muted block mb-1">{label}</label>
            <input
              type={type}
              value={(editing as Record<string, unknown>)[key] as string ?? ''}
              onChange={e => setEditing({ ...editing, [key]: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] focus:outline-none focus:border-gold"
            />
          </div>
        ))}

        {/* Foto principal */}
        <div>
          <label className="text-[12px] text-muted block mb-1">Foto principal</label>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleMainImage} className="hidden" />
          <button onClick={() => fileRef.current?.click()} disabled={uploading}
            className="w-full h-10 px-3 rounded-lg bg-elevated border border-border border-dashed text-muted text-[14px] flex items-center gap-2 hover:border-gold transition-colors disabled:opacity-50">
            <Upload className="w-4 h-4" />
            {uploading ? 'Enviando...' : editing.image_url ? 'Trocar foto' : 'Selecionar foto'}
          </button>
          {editing.image_url && (
            <img src={editing.image_url} alt="" className="w-20 h-20 rounded-lg object-cover mt-2 border border-border" />
          )}
        </div>

        {/* Fotos extras */}
        <div>
          <label className="text-[12px] text-muted block mb-1">Fotos extras (galeria)</label>
          <input ref={extraFilesRef} type="file" accept="image/*" multiple onChange={handleExtraImages} className="hidden" />
          <button onClick={() => extraFilesRef.current?.click()} disabled={uploading}
            className="w-full h-10 px-3 rounded-lg bg-elevated border border-border border-dashed text-muted text-[14px] flex items-center gap-2 hover:border-gold transition-colors disabled:opacity-50">
            <Plus className="w-4 h-4" />
            {uploading ? 'Enviando...' : 'Adicionar fotos'}
          </button>
          {(editing.images || []).length > 0 && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {(editing.images || []).map((url, i) => (
                <div key={i} className="relative">
                  <img src={url} alt="" className="w-16 h-16 rounded-lg object-cover border border-border" />
                  <button onClick={() => removeExtraImage(i)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-danger flex items-center justify-center">
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Categoria */}
        <div>
          <label className="text-[12px] text-muted block mb-1">Categoria</label>
          <select
            value={editing.category || 'Nacional'}
            onChange={e => setEditing({ ...editing, category: e.target.value })}
            className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] focus:outline-none focus:border-gold"
          >
            <option value="Nacional">Nacional</option>
            <option value="Internacional">Internacional</option>
            <option value="Seleção">Seleção</option>
            <option value="Feminina">Feminina</option>
            <option value="Infantil">Infantil</option>
            <option value="Retrô">Retrô</option>
          </select>
        </div>

        {/* Estoque por tamanho */}
        <div>
          <label className="text-[12px] text-muted block mb-2">Estoque por tamanho</label>
          <p className="text-[11px] text-muted mb-2">Qtd {'>'} 0 = pronta entrega. Qtd = 0 = sob encomenda (7 a 15 dias).</p>
          <div className="space-y-2">
            {sizes.map(size => {
              const s = sizeStock[size] || { qty: 0, delivery: null }
              return (
                <div key={size} className="bg-elevated rounded-lg p-3 border border-border">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center font-bold text-[14px] text-gold shrink-0">{size}</span>
                    <div className="flex-1">
                      <label className="text-[10px] text-muted block mb-0.5">Qtd</label>
                      <input type="number" value={s.qty} min={0}
                        onChange={e => updateSizeStock(size, 'qty', e.target.value)}
                        className="w-full h-8 px-2 rounded bg-card border border-border text-text text-[13px] focus:outline-none focus:border-gold" />
                    </div>
                  </div>
                  <p className="text-[10px] mt-1.5 ml-11 font-medium">
                    {s.qty > 0
                      ? <span className="text-stock">✓ Pronta entrega ({s.qty} un.)</span>
                      : <span className="text-order">⏱ Sob encomenda (7 a 15 dias)</span>
                    }
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex gap-3">
          <label className="flex items-center gap-2 text-[13px] text-text">
            <input type="checkbox" checked={editing.is_new ?? false} onChange={e => setEditing({ ...editing, is_new: e.target.checked })} className="accent-gold" />
            Novo
          </label>
          <label className="flex items-center gap-2 text-[13px] text-text">
            <input type="checkbox" checked={editing.active ?? true} onChange={e => setEditing({ ...editing, active: e.target.checked })} className="accent-gold" />
            Ativo
          </label>
        </div>
        <div className="flex gap-2 pt-2">
          <button onClick={save} disabled={loading || uploading}
            className="flex-1 h-10 bg-gold text-bg font-bold text-[14px] rounded-lg disabled:opacity-50">
            {loading ? 'Salvando...' : 'Salvar'}
          </button>
          <button onClick={() => setEditing(null)}
            className="flex-1 h-10 bg-elevated text-text font-medium text-[14px] rounded-lg border border-border">
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <h2 className="font-bold text-[17px] text-text">{products.length} Produtos</h2>
        <button onClick={() => startEditing()}
          className="h-9 px-4 bg-gold text-bg font-bold text-[13px] rounded-lg flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Novo
        </button>
      </div>
      <div className="space-y-2">
        {products.map(p => (
          <div key={p.id} className="bg-card border border-border rounded-xl p-3 flex gap-3 items-center">
            <img src={p.image_url || 'https://via.placeholder.com/56x56/242424/999999?text=C'} alt="" className="w-14 h-14 rounded-lg object-cover bg-elevated shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-gold font-bold uppercase">{p.team} <span className="text-muted font-medium">• {p.category}</span></p>
              <p className="text-[14px] font-bold text-text truncate">{p.name}</p>
              <p className="text-[12px] text-muted">R$ {p.price} | Custo: R$ {p.cost_price}</p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button onClick={() => startEditing(p)} className="w-8 h-8 rounded-lg bg-elevated flex items-center justify-center text-text hover:text-gold">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => remove(p.id)} className="w-8 h-8 rounded-lg bg-elevated flex items-center justify-center text-text hover:text-danger">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function OrdersManager() {
  const [orders, setOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [showForm, setShowForm] = useState<false | 'pedido' | 'venda'>(false)
  const [filter, setFilter] = useState<'todos' | 'novo' | 'vendido' | 'cancelado'>('todos')
  const [newOrder, setNewOrder] = useState({ product_id: '', size: '', customer_name: '', customer_phone: '', price: 0, cost_price: 0, product_name: '' })
  const [editingPrice, setEditingPrice] = useState<{ id: string; price: number } | null>(null)
  const [editingCost, setEditingCost] = useState<{ id: string; cost_price: number } | null>(null)
  const [editingName, setEditingName] = useState<{ id: string; customer_name: string } | null>(null)

  async function updatePrice(id: string, price: number) {
    await supabase.from('orders').update({ price }).eq('id', id)
    setOrders(orders.map(o => o.id === id ? { ...o, price } : o))
    setEditingPrice(null)
  }

  async function updateCost(id: string, cost_price: number) {
    await supabase.from('orders').update({ cost_price }).eq('id', id)
    setOrders(orders.map(o => o.id === id ? { ...o, cost_price } : o))
    setEditingCost(null)
  }

  async function updateName(id: string, customer_name: string) {
    await supabase.from('orders').update({ customer_name: customer_name || null }).eq('id', id)
    setOrders(orders.map(o => o.id === id ? { ...o, customer_name: customer_name || null } : o))
    setEditingName(null)
  }

  useEffect(() => {
    const now = new Date()
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    Promise.all([
      supabase.from('orders').select('id,product_id,product_name,size,customer_name,customer_phone,status,price,cost_price,created_at,sold_at').eq('status', 'novo').order('created_at', { ascending: false }),
      supabase.from('orders').select('id,product_id,product_name,size,customer_name,customer_phone,status,price,cost_price,created_at,sold_at').neq('status', 'novo').or(`created_at.gte.${firstDay},sold_at.gte.${firstDay}`).order('created_at', { ascending: false }),
    ]).then(([pendingRes, recentRes]) => {
      const all = [...(pendingRes.data || []), ...(recentRes.data || [])] as unknown as Order[]
      all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      setOrders(all)
    })
    supabase.from('products').select('id,team,name,price,cost_price,sizes,size_stock').eq('active', true).order('team')
      .then(({ data }) => { if (data) setProducts(data as unknown as Product[]) })
  }, [])

  function selectProduct(id: string) {
    const p = products.find(x => x.id === id)
    if (p) setNewOrder({ ...newOrder, product_id: id, product_name: `${p.team} - ${p.name}`, price: p.price, cost_price: p.cost_price, size: p.sizes[0] || '' })
  }

  async function deductStock(productId: string, size: string) {
    const p = products.find(x => x.id === productId)
    if (!p || !p.size_stock?.[size]) return
    const updated = { ...p.size_stock, [size]: { ...p.size_stock[size], qty: Math.max(0, p.size_stock[size].qty - 1) } }
    await supabase.from('products').update({ size_stock: updated }).eq('id', productId)
    setProducts(products.map(x => x.id === productId ? { ...x, size_stock: updated } : x))
  }

  async function restoreStock(productId: string, size: string) {
    const p = products.find(x => x.id === productId)
    if (!p || !p.size_stock?.[size]) return
    const updated = { ...p.size_stock, [size]: { ...p.size_stock[size], qty: p.size_stock[size].qty + 1 } }
    await supabase.from('products').update({ size_stock: updated }).eq('id', productId)
    setProducts(products.map(x => x.id === productId ? { ...x, size_stock: updated } : x))
  }

  async function saveOrder() {
    if (!newOrder.product_name) return
    const isDirectSale = showForm === 'venda'
    const { data } = await supabase.from('orders').insert({
      product_id: newOrder.product_id || null,
      product_name: newOrder.product_name,
      size: newOrder.size,
      customer_name: newOrder.customer_name || null,
      customer_phone: newOrder.customer_phone || null,
      status: isDirectSale ? 'vendido' : 'novo',
      price: newOrder.price,
      cost_price: newOrder.cost_price,
      sold_at: isDirectSale ? new Date().toISOString() : null,
    }).select().single()
    if (data) {
      setOrders([data, ...orders])
      if (isDirectSale && newOrder.product_id) await deductStock(newOrder.product_id, newOrder.size)
      setShowForm(false)
      setNewOrder({ product_id: '', size: '', customer_name: '', customer_phone: '', price: 0, cost_price: 0, product_name: '' })
    }
  }

  async function markSold(id: string) {
    const order = orders.find(o => o.id === id)
    const sold_at = new Date().toISOString()
    await supabase.from('orders').update({ status: 'vendido', sold_at }).eq('id', id)
    setOrders(orders.map(o => o.id === id ? { ...o, status: 'vendido', sold_at } : o))
    if (order?.product_id && order.size) await deductStock(order.product_id, order.size)
  }

  async function markCancelled(id: string) {
    const order = orders.find(o => o.id === id)
    await supabase.from('orders').update({ status: 'cancelado' }).eq('id', id)
    setOrders(orders.map(o => o.id === id ? { ...o, status: 'cancelado' } : o))
    if (order?.status === 'vendido' && order.product_id && order.size) await restoreStock(order.product_id, order.size)
  }

  async function reopen(id: string) {
    const order = orders.find(o => o.id === id)
    await supabase.from('orders').update({ status: 'novo', sold_at: null }).eq('id', id)
    setOrders(orders.map(o => o.id === id ? { ...o, status: 'novo', sold_at: null } : o))
    if (order?.status === 'vendido' && order.product_id && order.size) await restoreStock(order.product_id, order.size)
  }

  async function deleteOrder(id: string) {
    const order = orders.find(o => o.id === id)
    if (order?.status === 'vendido' && order.product_id && order.size) await restoreStock(order.product_id, order.size)
    await supabase.from('orders').delete().eq('id', id)
    setOrders(orders.filter(o => o.id !== id))
  }

  const filtered = filter === 'todos' ? orders : orders.filter(o => o.status === filter)
  const counts = { novo: orders.filter(o => o.status === 'novo').length, vendido: orders.filter(o => o.status === 'vendido').length, cancelado: orders.filter(o => o.status === 'cancelado').length }
  const statusColor = (s: string) => s === 'vendido' ? 'bg-green-500/20 text-green-400 border-green-500/30' : s === 'cancelado' ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <h2 className="font-bold text-[17px] text-text">{orders.length} Pedidos</h2>
        <div className="flex gap-1.5">
          {showForm ? (
            <button onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg bg-elevated text-muted text-[13px] font-bold border border-border/50">
              Cancelar
            </button>
          ) : (
            <>
              <button onClick={() => setShowForm('venda')}
                className="px-3 py-1.5 rounded-lg bg-green-500/20 text-green-400 border border-green-500/30 text-[12px] font-bold">
                + Venda
              </button>
              <button onClick={() => setShowForm('pedido')}
                className="px-3 py-1.5 rounded-lg bg-gold text-bg text-[12px] font-bold">
                + Pedido
              </button>
            </>
          )}
        </div>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-2.5 text-center">
          <p className="text-[18px] font-bold text-yellow-300">{counts.novo}</p>
          <p className="text-[10px] text-yellow-300/70 uppercase tracking-wider">Aguardando</p>
        </div>
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-2.5 text-center">
          <p className="text-[18px] font-bold text-green-400">{counts.vendido}</p>
          <p className="text-[10px] text-green-400/70 uppercase tracking-wider">Vendidos</p>
        </div>
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-2.5 text-center">
          <p className="text-[18px] font-bold text-red-400">{counts.cancelado}</p>
          <p className="text-[10px] text-red-400/70 uppercase tracking-wider">Cancelados</p>
        </div>
      </div>

      {/* Filtro */}
      <div className="flex gap-1.5 mb-3 overflow-x-auto no-scrollbar">
        {(['todos', 'novo', 'vendido', 'cancelado'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors shrink-0 ${
              filter === f ? 'bg-gold text-bg' : 'bg-elevated text-muted border border-border/50'
            }`}>
            {f === 'todos' ? `Todos (${orders.length})` : f === 'novo' ? `Novos (${counts.novo})` : f === 'vendido' ? `Vendidos (${counts.vendido})` : `Cancelados (${counts.cancelado})`}
          </button>
        ))}
      </div>

      {showForm && (
        <div className="bg-card border border-gold/30 rounded-xl p-4 mb-4 space-y-3">
          <p className="text-[13px] text-gold font-medium">{showForm === 'venda' ? 'Registrar venda realizada (tira do estoque)' : 'Registrar pedido que chegou pelo WhatsApp'}</p>
          <div>
            <label className="text-[11px] text-muted uppercase tracking-wider">Produto do catálogo</label>
            <select value={newOrder.product_id} onChange={e => selectProduct(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] mt-1">
              <option value="">Selecionar produto...</option>
              {products.map(p => <option key={p.id} value={p.id}>{p.team} - {p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-muted uppercase tracking-wider">Ou digite o nome manualmente</label>
            <input value={newOrder.product_name} onChange={e => setNewOrder({ ...newOrder, product_name: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] mt-1" placeholder="Ex: Corinthians - Manto 2025" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-muted uppercase tracking-wider">Tamanho</label>
              <select value={newOrder.size} onChange={e => setNewOrder({ ...newOrder, size: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] mt-1">
                <option value="">Tam</option>
                {(newOrder.product_id ? products.find(p => p.id === newOrder.product_id)?.sizes || [] : ['P','M','G','GG','2XL','3XL']).map(s =>
                  <option key={s} value={s}>{s}</option>
                )}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-muted uppercase tracking-wider">Preço de venda</label>
              <input type="number" value={newOrder.price || ''} onChange={e => setNewOrder({ ...newOrder, price: +e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] mt-1" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-muted uppercase tracking-wider">Nome do cliente</label>
              <input value={newOrder.customer_name} onChange={e => setNewOrder({ ...newOrder, customer_name: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] mt-1" placeholder="Opcional" />
            </div>
            <div>
              <label className="text-[11px] text-muted uppercase tracking-wider">Telefone</label>
              <input value={newOrder.customer_phone} onChange={e => setNewOrder({ ...newOrder, customer_phone: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] mt-1" placeholder="Opcional" />
            </div>
          </div>
          <button onClick={saveOrder}
            className="w-full h-11 rounded-lg bg-gold text-bg font-bold text-[14px]">
            {showForm === 'venda' ? 'Registrar Venda' : 'Registrar Pedido'}
          </button>
        </div>
      )}

      {filtered.length === 0 && !showForm && <p className="text-[14px] text-muted">Nenhum pedido nessa categoria.</p>}
      <div className="space-y-2">
        {filtered.map(o => (
          <div key={o.id} className={`bg-card border rounded-xl p-3 ${o.status === 'novo' ? 'border-yellow-500/40' : 'border-border'}`}>
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <p className="font-bold text-[14px] text-text">{o.product_name}</p>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${statusColor(o.status)}`}>{o.status}</span>
                </div>
                {editingName?.id === o.id ? (
                  <div className="flex items-center gap-1">
                    <span className="text-[12px] text-muted">Tam: {o.size} |</span>
                    <input type="text" value={editingName.customer_name} onChange={e => setEditingName({ ...editingName, customer_name: e.target.value })}
                      placeholder="Nome (referência)"
                      className="w-[140px] h-6 px-1.5 rounded bg-elevated border border-gold/50 text-text text-[12px]" autoFocus
                      onKeyDown={e => e.key === 'Enter' && updateName(o.id, editingName.customer_name)} />
                    <button onClick={() => updateName(o.id, editingName.customer_name)} className="text-green-400 text-[13px] font-bold">✓</button>
                  </div>
                ) : (
                  <p className="text-[12px] text-muted cursor-pointer" onClick={() => setEditingName({ id: o.id, customer_name: o.customer_name || '' })}>
                    Tam: {o.size}{o.customer_name ? ` | ${o.customer_name}` : ''} <span className="text-[9px]">✎</span>
                  </p>
                )}
                {o.customer_phone && <p className="text-[12px] text-muted">{o.customer_phone}</p>}
                <p className="text-[11px] text-muted mt-1">{new Date(o.created_at).toLocaleDateString('pt-BR')}</p>
              </div>
              <div className="text-right">
                {editingPrice?.id === o.id ? (
                  <div className="flex items-center gap-1">
                    <span className="text-[13px] text-muted">R$</span>
                    <input type="number" value={editingPrice.price} onChange={e => setEditingPrice({ ...editingPrice, price: +e.target.value })}
                      className="w-[70px] h-7 px-2 rounded bg-elevated border border-gold/50 text-gold text-[14px] font-bold text-right" autoFocus />
                    <button onClick={() => updatePrice(o.id, editingPrice.price)} className="text-green-400 text-[14px] font-bold">✓</button>
                  </div>
                ) : (
                  <p className="font-bold text-[15px] text-gold cursor-pointer" onClick={() => o.status === 'novo' && setEditingPrice({ id: o.id, price: o.price })}>
                    R$ {o.price}{o.status === 'novo' && <span className="text-[10px] text-muted ml-1">✎</span>}
                  </p>
                )}
                {editingCost?.id === o.id ? (
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[11px] text-muted">Custo R$</span>
                    <input type="number" value={editingCost.cost_price} onChange={e => setEditingCost({ ...editingCost, cost_price: +e.target.value })}
                      className="w-[60px] h-6 px-1.5 rounded bg-elevated border border-gold/50 text-muted text-[12px] font-bold text-right" autoFocus />
                    <button onClick={() => updateCost(o.id, editingCost.cost_price)} className="text-green-400 text-[13px] font-bold">✓</button>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted mt-0.5 cursor-pointer" onClick={() => o.status === 'novo' && setEditingCost({ id: o.id, cost_price: o.cost_price || 0 })}>
                    Custo: R$ {(o.cost_price || 0).toFixed(0)}{o.status === 'novo' && <span className="text-[9px] ml-1">✎</span>}
                  </p>
                )}
                {o.status === 'vendido' && <p className="text-[11px] text-green-400">Lucro: R$ {((o.price || 0) - (o.cost_price || 0)).toFixed(2)}</p>}
              </div>
            </div>
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {o.status === 'novo' && (
                <>
                  <button onClick={() => markSold(o.id)}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-bold bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30 transition-colors">
                    ✓ Vendido
                  </button>
                  <button onClick={() => markCancelled(o.id)}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors">
                    ✗ Não vendeu
                  </button>
                </>
              )}
              {(o.status === 'vendido' || o.status === 'cancelado') && (
                <button onClick={() => reopen(o.id)}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-elevated text-muted border border-border/50">
                  Reabrir
                </button>
              )}
              <button onClick={() => { if (confirm('Excluir este pedido?')) deleteOrder(o.id) }}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-elevated text-red-400 border border-red-400/30 ml-auto">
                excluir
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function BannersManager() {
  const [config, setConfig] = useState<StoreConfig | null>(null)
  const [loading, setLoading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase.from('store_config').select('*').single()
      .then(({ data }) => { if (data) setConfig(data) })
  }, [])

  const banners = config?.banner_images || []

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files) return
    setLoading(true)
    const urls: string[] = []
    for (const file of Array.from(files)) {
      const url = await uploadImage(file, 'images', 'banners')
      if (url) urls.push(url)
    }
    const updated = [...banners, ...urls]
    await supabase.from('store_config').update({ banner_images: updated }).eq('id', 1)
    setConfig(config ? { ...config, banner_images: updated } : null)
    setLoading(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  async function removeBanner(idx: number) {
    const updated = banners.filter((_, i) => i !== idx)
    await supabase.from('store_config').update({ banner_images: updated }).eq('id', 1)
    setConfig(config ? { ...config, banner_images: updated } : null)
  }

  return (
    <div>
      <h2 className="font-bold text-[17px] text-text mb-1">Banners do Catálogo</h2>
      <p className="text-[12px] text-muted mb-4">Fotos que aparecem atrás do perfil, passando automaticamente. Recomendado: 4 fotos.</p>

      <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
      <button onClick={() => fileRef.current?.click()} disabled={loading}
        className="w-full h-12 mb-4 rounded-lg bg-elevated border-2 border-border border-dashed text-muted text-[14px] flex items-center justify-center gap-2 hover:border-gold transition-colors disabled:opacity-50">
        <Upload className="w-5 h-5" />
        {loading ? 'Enviando...' : 'Selecionar fotos do celular / computador'}
      </button>

      {banners.length === 0 && <p className="text-[14px] text-muted">Nenhum banner. Adicione fotos acima.</p>}

      <div className="space-y-2">
        {banners.map((url, i) => (
          <div key={i} className="bg-card border border-border rounded-xl p-2 flex gap-3 items-center">
            <img src={url} alt="" className="w-20 h-12 rounded-lg object-cover bg-elevated shrink-0" />
            <p className="text-[12px] text-muted flex-1 min-w-0 truncate">Banner {i + 1}</p>
            <button onClick={() => removeBanner(i)} className="w-8 h-8 rounded-lg bg-elevated flex items-center justify-center text-text hover:text-danger shrink-0">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function ConfigManager() {
  const [storeName, setStoreName] = useState('SOU FANÁTICO')
  const [salesCount, setSalesCount] = useState(150)
  const [tagline, setTagline] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [profileImage, setProfileImage] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase.from('store_config').select('*').single().then(({ data }) => {
      if (data) {
        setStoreName(data.store_name || 'SOU FANÁTICO')
        setSalesCount(data.sales_count || 150)
        setTagline(data.tagline || '')
        setOwnerName(data.owner_name || '')
        setProfileImage(data.profile_image || '')
      }
    })
  }, [])

  async function handleProfilePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const url = await uploadImage(file, 'images', 'profile')
    if (url) setProfileImage(url)
    setUploading(false)
  }

  async function save() {
    setSaving(true)
    await supabase.from('store_config').update({
      store_name: storeName,
      sales_count: salesCount,
      tagline,
      owner_name: ownerName,
      profile_image: profileImage,
    }).eq('id', 1)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="space-y-4">
      <h2 className="font-bold text-[17px] text-text">Configurações do Catálogo</h2>

      <div>
        <label className="text-[12px] text-muted block mb-1">Nome da loja</label>
        <input type="text" value={storeName} onChange={e => setStoreName(e.target.value)}
          className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] focus:outline-none focus:border-gold" />
        <p className="text-[11px] text-muted mt-1">Aparece no topo do catálogo e no menu</p>
      </div>

      <div>
        <label className="text-[12px] text-muted block mb-1">Seu nome</label>
        <input type="text" value={ownerName} onChange={e => setOwnerName(e.target.value)}
          className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] focus:outline-none focus:border-gold" />
      </div>

      <div>
        <label className="text-[12px] text-muted block mb-1">Frase do perfil (tagline)</label>
        <input type="text" value={tagline} onChange={e => setTagline(e.target.value)}
          className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] focus:outline-none focus:border-gold" />
      </div>

      <div>
        <label className="text-[12px] text-muted block mb-1">Quantidade de camisas vendidas</label>
        <input type="number" value={salesCount} onChange={e => setSalesCount(Number(e.target.value))}
          className="w-full h-10 px-3 rounded-lg bg-elevated border border-border text-text text-[14px] focus:outline-none focus:border-gold" />
        <p className="text-[11px] text-muted mt-1">Aparece como "+{salesCount} vendidas" no catálogo</p>
      </div>

      <div>
        <label className="text-[12px] text-muted block mb-1">Foto de perfil</label>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleProfilePhoto} className="hidden" />
        <button onClick={() => fileRef.current?.click()} disabled={uploading}
          className="w-full h-10 px-3 rounded-lg bg-elevated border border-border border-dashed text-muted text-[14px] flex items-center gap-2 hover:border-gold transition-colors disabled:opacity-50">
          <Upload className="w-4 h-4" />
          {uploading ? 'Enviando...' : profileImage ? 'Trocar foto' : 'Selecionar foto'}
        </button>
        {profileImage && (
          <img src={profileImage} alt="" className="w-16 h-16 rounded-full object-cover mt-2 border-2 border-gold" />
        )}
      </div>

      <button onClick={save} disabled={saving || uploading}
        className="w-full h-10 bg-gold text-bg font-bold text-[14px] rounded-lg disabled:opacity-50">
        {saving ? 'Salvando...' : saved ? 'Salvo ✓' : 'Salvar Configurações'}
      </button>
    </div>
  )
}
