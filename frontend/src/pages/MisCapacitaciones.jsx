import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { NIVELES, formatoSesion, soles } from '../lib/formato.js'

const ETIQUETA_ESTADO = { BORRADOR: 'Borrador', PUBLICADA: 'Publicada', OCULTA: 'Oculta' }

// Panel del capacitador: sus capacitaciones, con publicar / ocultar / republicar (RF-19, RF-20).
export default function MisCapacitaciones() {
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')
  const [trabajando, setTrabajando] = useState(null)

  const cargar = useCallback(() => {
    api('/mis-capacitaciones').then((d) => setLista(d.capacitaciones)).catch((e) => setError(e.message))
  }, [])
  useEffect(() => { cargar() }, [cargar])

  async function cambiarEstado(c, estado) {
    setTrabajando(c.id)
    setError('')
    try {
      await api(`/mis-capacitaciones/${c.id}/estado`, { method: 'POST', body: { estado } })
      cargar()
    } catch (e) {
      setError(e.message)
    } finally {
      setTrabajando(null)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Mis capacitaciones</h1>
          <p>Crea, publica y administra tus capacitaciones.</p>
        </div>
        <Link to="/mis-capacitaciones/nueva" className="btn-primario">+ Nueva capacitación</Link>
      </div>

      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {!lista && !error && <p className="nota">Cargando…</p>}

      {lista?.length === 0 && (
        <div className="empty">
          <div className="empty-icon">＋</div>
          <h2>Aún no has creado capacitaciones</h2>
          <p>Crea la primera: se guarda como borrador hasta que la publiques.</p>
        </div>
      )}

      <div className="lista-filas">
        {lista?.map((c) => (
          <article className="fila-tarjeta" key={c.id}>
            <div className="fila-info">
              <span className="fila-titulo">{c.nombre}</span>
              <span className="nota">{c.categoria} · {NIVELES[c.nivel]} · {soles(c.precio)}</span>
              <span className="nota">
                {c.sesiones[0] ? `🗓️ ${formatoSesion(c.sesiones[0])}${c.sesiones.length > 1 ? ` (+${c.sesiones.length - 1} más)` : ''}` : 'Sin fechas definidas'}
              </span>
            </div>
            <div className="fila-estado">
              <span className={`badge badge-${c.estado.toLowerCase()}`}>{ETIQUETA_ESTADO[c.estado]}</span>
              <span className="nota">{c.inscritos} / {c.capacidadMaxima} inscritos</span>
            </div>
            <div className="fila-acciones">
              {c.estado !== 'BORRADOR' && <Link className="btn-sec btn-chico" to={`/mis-capacitaciones/${c.id}/seguimiento`}>Seguimiento</Link>}
              <Link className="btn-sec btn-chico" to={`/mis-capacitaciones/${c.id}/editar`}>Editar</Link>
              {c.estado === 'PUBLICADA'
                ? <button className="btn-sec btn-chico" disabled={trabajando === c.id} onClick={() => cambiarEstado(c, 'OCULTA')}>Ocultar</button>
                : <button className="btn-primario btn-chico" disabled={trabajando === c.id} onClick={() => cambiarEstado(c, 'PUBLICADA')}>
                    {c.estado === 'OCULTA' ? 'Republicar' : 'Publicar'}
                  </button>}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
