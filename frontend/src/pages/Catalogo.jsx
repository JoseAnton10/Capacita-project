import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import TarjetaCapacitacion from '../components/TarjetaCapacitacion.jsx'
import { OPCIONES_FECHA, rangoDeFecha } from '../lib/fechas.js'
import { NIVELES } from '../lib/formato.js'

const ORDENES = [
  { valor: 'proximas', etiqueta: 'Próximas primero' },
  { valor: 'recientes', etiqueta: 'Más recientes' },
  { valor: 'precio_asc', etiqueta: 'Menor precio' },
  { valor: 'precio_desc', etiqueta: 'Mayor precio' },
  { valor: 'valoradas', etiqueta: 'Mejor valoradas' },
]
const FILTROS_VACIOS = { busqueda: '', categoria: '', tema: '', nivel: '', gratuitas: false, ciudad: '', fecha: '', desde: '', hasta: '' }

// Parámetros de la consulta a la API según los filtros elegidos.
function construirParametros(f, orden, pagina) {
  const p = new URLSearchParams({ orden, pagina: String(pagina) })
  if (f.busqueda.trim()) p.set('q', f.busqueda.trim())
  if (f.categoria) p.set('categoria', f.categoria)
  if (f.tema) p.set('tema', f.tema)
  if (f.nivel) p.set('nivel', f.nivel)
  if (f.ciudad) p.set('ciudad', f.ciudad)
  if (f.gratuitas) p.set('precioMax', '0')
  for (const [clave, valor] of Object.entries(rangoDeFecha(f.fecha, f.desde, f.hasta))) p.set(clave, valor)
  return p
}

// HU-07: catálogo público con búsqueda, categorías (chips), tema, nivel, precio, ciudad, fecha y orden.
// Se muestra por páginas: "Cargar más" agrega la siguiente.
export default function Catalogo() {
  const { usuario, cargando: cargandoSesion } = useAuth()
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [orden, setOrden] = useState('proximas')
  const [opciones, setOpciones] = useState({ categorias: [], temas: [], ciudades: [] })
  const [capacitaciones, setCapacitaciones] = useState([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [hayMas, setHayMas] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [cargandoMas, setCargandoMas] = useState(false)
  const [error, setError] = useState('')

  const cambiar = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }))
  const hayFiltros = JSON.stringify(filtros) !== JSON.stringify(FILTROS_VACIOS)

  useEffect(() => {
    api('/capacitaciones/filtros').then(setOpciones).catch(() => {})
  }, [])

  // Primera página. Pausa de 300 ms para no pedir en cada tecla, y se descarta la respuesta de una
  // consulta vieja si ya se pidió otra. Espera a conocer la sesión para traer bien los "guardados".
  useEffect(() => {
    if (cargandoSesion) return undefined
    let vigente = true
    const espera = setTimeout(() => {
      setCargando(true)
      api(`/capacitaciones?${construirParametros(filtros, orden, 1)}`)
        .then((d) => {
          if (!vigente) return
          setCapacitaciones(d.capacitaciones)
          setTotal(d.total)
          setHayMas(d.hayMas)
          setPagina(1)
          setError('')
        })
        .catch((e) => { if (vigente) setError(e.message) })
        .finally(() => { if (vigente) setCargando(false) })
    }, 300)
    return () => { vigente = false; clearTimeout(espera) }
  }, [filtros, orden, usuario?.id, cargandoSesion])

  const cargarMas = useCallback(async () => {
    setCargandoMas(true)
    try {
      const d = await api(`/capacitaciones?${construirParametros(filtros, orden, pagina + 1)}`)
      setCapacitaciones((actuales) => {
        const ya = new Set(actuales.map((c) => c.id))
        return [...actuales, ...d.capacitaciones.filter((c) => !ya.has(c.id))]
      })
      setTotal(d.total)
      setHayMas(d.hayMas)
      setPagina(d.pagina)
    } catch (e) {
      setError(e.message)
    } finally {
      setCargandoMas(false)
    }
  }, [filtros, orden, pagina])

  const cambiarFavorito = (id, valor) =>
    setCapacitaciones((lista) => lista.map((c) => (c.id === id ? { ...c, favorito: valor } : c)))

  const n = capacitaciones.length

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Capacitaciones</h1>
          <p>Explora el catálogo y encuentra la formación ideal para ti.</p>
        </div>
        {!(cargando && n === 0) && <span className="count">{total} {total === 1 ? 'capacitación' : 'capacitaciones'}</span>}
      </div>

      <label className="search">
        <span className="search-icon" />
        <input
          type="search"
          value={filtros.busqueda}
          onChange={cambiar('busqueda')}
          placeholder="Buscar por nombre, tema, categoría, ciudad o docente"
        />
      </label>

      <div className="filters">
        <div className="chips">
          {['', ...opciones.categorias].map((c) => (
            <button key={c || 'todas'} type="button" className={`chip ${filtros.categoria === c ? 'active' : ''}`} onClick={() => setFiltros((f) => ({ ...f, categoria: c }))}>
              {c || 'Todas'}
            </button>
          ))}
        </div>
        <div className="dropdowns">
          <select value={filtros.tema} onChange={cambiar('tema')} aria-label="Tema">
            <option value="">Tema</option>
            {opciones.temas.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={filtros.nivel} onChange={cambiar('nivel')} aria-label="Nivel">
            <option value="">Nivel</option>
            {Object.entries(NIVELES).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
          </select>
          <select value={filtros.gratuitas ? 'gratis' : ''} onChange={(e) => setFiltros((f) => ({ ...f, gratuitas: e.target.value === 'gratis' }))} aria-label="Precio">
            <option value="">Precio</option>
            <option value="gratis">Gratuitas</option>
          </select>
          {opciones.ciudades.length > 1 && (
            <select value={filtros.ciudad} onChange={cambiar('ciudad')} aria-label="Ciudad">
              <option value="">Ciudad</option>
              {opciones.ciudades.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <select value={filtros.fecha} onChange={cambiar('fecha')} aria-label="Fecha">
            {OPCIONES_FECHA.map((o) => <option key={o.valor} value={o.valor}>{o.valor ? o.etiqueta : 'Fecha'}</option>)}
          </select>
          <select value={orden} onChange={(e) => setOrden(e.target.value)} aria-label="Ordenar por">
            {ORDENES.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
          </select>
        </div>
      </div>

      {(filtros.fecha === 'rango' || hayFiltros) && (
        <div className="filtro-fechas">
          {filtros.fecha === 'rango' && (
            <>
              <label>Desde <input type="date" value={filtros.desde} max={filtros.hasta || undefined} onChange={cambiar('desde')} /></label>
              <label>Hasta <input type="date" value={filtros.hasta} min={filtros.desde || undefined} onChange={cambiar('hasta')} /></label>
            </>
          )}
          {hayFiltros && (
            <button type="button" className="btn-sec btn-chico" onClick={() => setFiltros(FILTROS_VACIOS)}>Limpiar filtros</button>
          )}
        </div>
      )}

      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}

      <div className="course-grid">
        {capacitaciones.map((c) => <TarjetaCapacitacion key={c.id} c={c} onFavorito={cambiarFavorito} />)}
      </div>

      {hayMas && (
        <div className="paginacion">
          <span className="nota">Mostrando {n} de {total}</span>
          <button type="button" className="btn-sec" disabled={cargandoMas} onClick={cargarMas}>
            {cargandoMas ? 'Cargando…' : 'Cargar más'}
          </button>
        </div>
      )}

      {!error && !cargando && n === 0 && (
        <div className="empty">
          <div className="empty-icon">⌕</div>
          <h2>No encontramos capacitaciones</h2>
          <p>Prueba con otros términos o filtros.</p>
          {hayFiltros && <button type="button" className="btn-sec btn-chico" onClick={() => setFiltros(FILTROS_VACIOS)}>Limpiar filtros</button>}
        </div>
      )}
    </>
  )
}
