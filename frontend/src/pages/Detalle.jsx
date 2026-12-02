import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import AvatarOrganizador from '../components/AvatarOrganizador.jsx'
import BotonFavorito from '../components/BotonFavorito.jsx'
import Compartir from '../components/Compartir.jsx'
import { Estrellas } from '../components/Estrellas.jsx'
import MapaUbicacion from '../components/MapaUbicacion.jsx'
import Portada from '../components/Portada.jsx'
import { NIVELES, formatoSesionLarga, haySesionesPorVenir, horas, lineas, soles, yaInicio } from '../lib/formato.js'

const METODOS = [
  { valor: 'TARJETA', etiqueta: 'Tarjeta' },
  { valor: 'YAPE', etiqueta: 'Yape' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
]

// Detalle de una capacitación + inscripción, pago simulado y cancelación (RF-08 a RF-14).
export default function Detalle() {
  const { id } = useParams()
  const { usuario } = useAuth()
  const ubicacion = useLocation()
  const [c, setC] = useState(null)
  const [resenas, setResenas] = useState([])
  const [miInscripcion, setMiInscripcion] = useState(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [trabajando, setTrabajando] = useState(false)
  const [metodo, setMetodo] = useState('')

  const cargar = useCallback(() => {
    api(`/capacitaciones/${id}`)
      .then((d) => { setC(d.capacitacion); setResenas(d.resenas); setMiInscripcion(d.miInscripcion); setError('') })
      .catch((e) => setError(e.message))
  }, [id])

  useEffect(() => { cargar() }, [cargar, usuario?.id])

  async function accion(fn, textoOk) {
    setTrabajando(true)
    setMensaje('')
    setError('')
    try {
      await fn()
      if (textoOk) setMensaje(textoOk)
      cargar()
    } catch (e) {
      setError(e.message)
    } finally {
      setTrabajando(false)
    }
  }

  const inscribirse = () =>
    accion(() => api('/inscripciones', { method: 'POST', body: { capacitacionId: c.id } }),
      c.precio === 0 ? '¡Inscripción confirmada!' : 'Cupo reservado. Completa el pago para confirmar tu inscripción.')

  const pagar = () =>
    accion(() => api(`/inscripciones/${miInscripcion.id}/pago`, { method: 'POST', body: { metodo } }),
      '¡Pago registrado e inscripción confirmada!')

  const cancelar = () => {
    const reembolso = miInscripcion.estado === 'CONFIRMADA' && c.precio > 0
    if (!window.confirm(reembolso ? '¿Cancelar la inscripción? Se reembolsará tu pago (simulado).' : '¿Cancelar la inscripción?')) return
    accion(() => api(`/inscripciones/${miInscripcion.id}/cancelar`, { method: 'POST' }),
      reembolso ? 'Inscripción cancelada y pago reembolsado (simulado).' : 'Inscripción cancelada.')
  }

  if (error && !c) {
    return (
      <>
        <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>
        <Link to="/" className="enlace-volver">← Volver al catálogo</Link>
      </>
    )
  }
  if (!c) return <p className="nota">Cargando…</p>

  const activa = miInscripcion && miInscripcion.estado !== 'CANCELADA'
  const sinCupos = c.cuposDisponibles === 0
  const iniciada = yaInicio(c.sesiones)
  const enlace = `${window.location.origin}/capacitaciones/${c.id}`
  const incluye = lineas(c.incluye)
  const requisitos = lineas(c.requisitos)

  return (
    <>
      <Link to="/" className="enlace-volver">← Volver al catálogo</Link>

      <div className="detalle-grid">
        <div className="detalle-principal">
          <Portada c={c} grande />

          <h1>{c.nombre}</h1>
          {c.resumen && <p className="resumen-detalle">{c.resumen}</p>}
          <div className="teacher grande">
            <Link to={`/organizadores/${c.organizadorId}`} className="teacher-enlace">
              <AvatarOrganizador nombre={c.organizador} fotoUrl={c.organizadorFotoUrl} />
              <span>{c.organizador}</span>
            </Link>
            {c.organizadorTipo === 'INSTITUCION' && <span className="pill">Institución</span>}
          </div>
          <div className="meta">
            <span>◷ {horas(c.duracionHoras)}</span>
            <span className="pill">{NIVELES[c.nivel]}</span>
            {c.tema && <span className="pill">{c.tema}</span>}
            {c.valoraciones > 0 && (
              <span className="valoracion-linea"><Estrellas valor={c.valoracionPromedio} /> {c.valoracionPromedio.toFixed(1)} ({c.valoraciones})</span>
            )}
          </div>

          <section className="panel">
            <h2>Descripción</h2>
            <p>{c.descripcion}</p>
          </section>

          {(incluye.length > 0 || requisitos.length > 0) && (
            <div className="paneles-doble">
              {incluye.length > 0 && (
                <section className="panel">
                  <h2>Qué incluye</h2>
                  <ul className="lista-check">{incluye.map((t, k) => <li key={k}>{t}</li>)}</ul>
                </section>
              )}
              {requisitos.length > 0 && (
                <section className="panel">
                  <h2>Requisitos previos</h2>
                  <ul className="lista-punto">{requisitos.map((t, k) => <li key={k}>{t}</li>)}</ul>
                </section>
              )}
            </div>
          )}

          {c.temario && (
            <section className="panel">
              <h2>Temario</h2>
              <p className="preformateado">{c.temario}</p>
            </section>
          )}

          <section className="panel">
            <h2>Fechas y horarios</h2>
            {c.sesiones.length === 0
              ? <p>Aún no hay fechas definidas.</p>
              : (
                <ul className="lista-sesiones">
                  {c.sesiones.map((s) => (
                    <li key={s.id}>
                      <span>🗓️ {formatoSesionLarga(s)}</span>
                      {s.titulo && <span className="sesion-tema">{s.titulo}</span>}
                    </li>
                  ))}
                </ul>
              )}
          </section>

          {c.invitados?.length > 0 && (
            <section className="panel">
              <h2>Docentes invitados</h2>
              <div className="invitados">
                {c.invitados.map((i, k) => (
                  <div className="invitado" key={k}>
                    <AvatarOrganizador nombre={i.nombre} />
                    <div>
                      <strong>{i.nombre}</strong>
                      {i.cargo && <span className="nota">{i.cargo}</span>}
                      {i.descripcion && <p>{i.descripcion}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="panel">
            <h2>Ubicación</h2>
            <p>📍 {c.direccion}</p>
            {c.latitud != null && c.longitud != null && <MapaUbicacion latitud={c.latitud} longitud={c.longitud} />}
          </section>

          {c.preguntasFrecuentes?.length > 0 && (
            <section className="panel">
              <h2>Preguntas frecuentes</h2>
              <div className="faq">
                {c.preguntasFrecuentes.map((p, k) => (
                  <details key={k}>
                    <summary>{p.pregunta}</summary>
                    <p>{p.respuesta}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section className="panel">
            <h2>Valoraciones</h2>
            {resenas.length === 0 ? (
              <p className="nota">Aún no hay valoraciones. Solo quienes completan la capacitación pueden valorarla.</p>
            ) : (
              resenas.map((r, k) => (
                <div className="resena" key={k}>
                  <span className="valoracion-linea"><Estrellas valor={r.puntuacion} /> <strong>{r.autor}</strong></span>
                  {r.comentario && <p>{r.comentario}</p>}
                </div>
              ))
            )}
          </section>
        </div>

        <aside className="detalle-lateral"><div className="sticky">
          <div className="panel">
            <div className="precio-grande">{soles(c.precio)}</div>
            <p className={`cupos-linea ${sinCupos ? 'agotado' : ''}`}>
              {sinCupos ? 'Sin cupos disponibles' : `${c.cuposDisponibles} de ${c.capacidadMaxima} cupos disponibles`}
            </p>

            {mensaje && <p className="helper helper-success" role="status"><span>✓</span> {mensaje}</p>}
            {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}

            {!usuario && (
              <Link className="btn-primario bloque" to="/login" state={{ desde: ubicacion.pathname }}>
                Inicia sesión para inscribirte
              </Link>
            )}

            {usuario && usuario.rol !== 'PARTICIPANTE' && (
              <p className="nota">Solo las cuentas de estudiante pueden inscribirse en capacitaciones.</p>
            )}

            {usuario?.rol === 'PARTICIPANTE' && !activa && (
              <button className="btn-primario bloque" disabled={trabajando || sinCupos || iniciada} onClick={inscribirse}>
                {iniciada ? 'Inscripciones cerradas' : sinCupos ? 'Sin cupos' : trabajando ? 'Procesando…' : c.precio === 0 ? 'Inscribirme gratis' : 'Inscribirme'}
              </button>
            )}

            {activa && miInscripcion.estado === 'PENDIENTE' && (
              <div className="pago">
                <span className="badge badge-pendiente">Pago pendiente</span>
                <p className="nota">Tu cupo está reservado. Elige un método para pagar.</p>
                <div className="metodos">
                  {METODOS.map((m) => (
                    <button key={m.valor} type="button" className={`role ${metodo === m.valor ? 'selected' : ''}`} aria-pressed={metodo === m.valor} onClick={() => setMetodo(m.valor)}>
                      <span>{m.etiqueta}</span>
                    </button>
                  ))}
                </div>
                <button className="btn-primario bloque" disabled={trabajando || !metodo} onClick={pagar}>
                  {trabajando ? 'Procesando…' : `Pagar ${soles(c.precio)}`}
                </button>
                <p className="aviso-simulado">Pago simulado: no se realiza ningún cobro real.</p>
              </div>
            )}

            {activa && miInscripcion.estado === 'CONFIRMADA' && (
              <div className="pago">
                <span className="badge badge-confirmada">Inscripción confirmada</span>
                {miInscripcion.pago && <p className="nota">Comprobante: <strong>{miInscripcion.pago.referencia}</strong></p>}
              </div>
            )}

            {activa && !iniciada && (
              <button className="btn-peligro bloque" disabled={trabajando} onClick={cancelar}>Cancelar inscripción</button>
            )}

            {miInscripcion?.estado === 'CANCELADA' && (
              <p className="nota">Tu inscripción anterior fue cancelada.{miInscripcion.pago?.estado === 'REEMBOLSADO' && ' El pago fue reembolsado (simulado).'}</p>
            )}
          </div>

          <div className="panel acciones-curso">
            <BotonFavorito variante="texto" capacitacionId={c.id} activo={Boolean(c.favorito)} onCambio={(valor) => setC((x) => ({ ...x, favorito: valor }))} />
            {haySesionesPorVenir(c.sesiones) && (
              <a className="btn-sec bloque" href={`/api/capacitaciones/${c.id}/calendario.ics`} download>🗓️ Agregar al calendario</a>
            )}
            <Compartir titulo={c.nombre} url={enlace} />
          </div>
        </div></aside>
      </div>
    </>
  )
}
