import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { Estrellas } from '../components/Estrellas.jsx'
import { formatoSesion, soles } from '../lib/formato.js'

const ETIQUETA_ESTADO = { PENDIENTE: 'Pago pendiente', CONFIRMADA: 'Confirmada', CANCELADA: 'Cancelada' }
const ETIQUETA_CAP = { BORRADOR: 'Borrador', PUBLICADA: 'Publicada', OCULTA: 'Oculta' }
const importe = (n) => `S/ ${Number(n).toFixed(2)}`

// Sesión que se muestra al abrir: la primera ya realizada con asistencia incompleta,
// si no la última realizada, si no la primera.
function sesionInicial(d) {
  const realizadas = d.sesiones.filter((s) => s.realizada)
  const incompleta = realizadas.find((s) => s.registrados < d.metricas.confirmados)
  return (incompleta ?? realizadas.at(-1) ?? d.sesiones[0])?.id ?? null
}

// Seguimiento del capacitador (RF-22 a RF-24): métricas, asistencia por sesión y lista de inscritos.
export default function Seguimiento() {
  const { id } = useParams()
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [sesionId, setSesionId] = useState(null)
  const [cambios, setCambios] = useState({}) // marcas sin guardar: inscripcionId → presente
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState('')

  const cargar = useCallback(() => {
    api(`/mis-capacitaciones/${id}/seguimiento`)
      .then((d) => { setDatos(d); setSesionId((actual) => actual ?? sesionInicial(d)) })
      .catch((e) => setError(e.message))
  }, [id])
  useEffect(() => { cargar() }, [cargar])

  if (error && !datos) return <><Link to="/mis-capacitaciones" className="enlace-volver">← Volver a mis capacitaciones</Link><p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p></>
  if (!datos) return <p className="nota">Cargando…</p>

  const { capacitacion: c, sesiones, inscritos, resenas, metricas: m } = datos
  const confirmados = inscritos.filter((i) => i.estado === 'CONFIRMADA')
  const sesion = sesiones.find((s) => s.id === sesionId)
  const valor = (i) => cambios[i.inscripcionId] ?? i.asistencias[sesionId]
  const hayCambios = Object.keys(cambios).length > 0

  const elegirSesion = (s) => { setSesionId(s.id); setCambios({}); setAviso(''); setError('') }
  const marcar = (i, presente) => { setCambios((x) => ({ ...x, [i.inscripcionId]: presente })); setAviso('') }

  async function guardar() {
    const registros = confirmados
      .filter((i) => valor(i) !== undefined)
      .map((i) => ({ inscripcionId: i.inscripcionId, presente: valor(i) }))
    if (registros.length === 0) return setError('Marca al menos un participante como presente o ausente.')
    setGuardando(true)
    setError('')
    try {
      setDatos(await api(`/mis-capacitaciones/${id}/sesiones/${sesionId}/asistencia`, { method: 'PUT', body: { registros } }))
      setCambios({})
      setAviso('Asistencia guardada.')
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <Link to="/mis-capacitaciones" className="enlace-volver">← Volver a mis capacitaciones</Link>
      <div className="page-head">
        <div>
          <h1>Seguimiento</h1>
          <p>{c.nombre}</p>
        </div>
        <span className={`badge badge-${c.estado.toLowerCase()}`}>{ETIQUETA_CAP[c.estado]}</span>
      </div>

      <div className="metricas">
        <div className="metrica"><span>Inscritos</span><strong>{m.inscritos} / {c.capacidadMaxima}</strong><small>{m.cuposDisponibles} cupos libres · {m.ocupacion}% de ocupación</small></div>
        <div className="metrica"><span>Confirmados</span><strong>{m.confirmados}</strong><small>{m.pendientes} con pago pendiente · {m.cancelados} cancelados</small></div>
        <div className="metrica"><span>Asistencia promedio</span><strong>{m.asistenciaPromedio === null ? '—' : `${m.asistenciaPromedio}%`}</strong><small>{m.sesionesRealizadas} de {m.sesionesTotal} sesiones realizadas</small></div>
        <div className="metrica"><span>Ingresos (simulados)</span><strong>{importe(m.ingresos)}</strong><small>{m.reembolsado > 0 ? `${importe(m.reembolsado)} reembolsado` : 'Sin reembolsos'}</small></div>
        <div className="metrica"><span>Valoración</span><strong>{m.valoracionPromedio === null ? '—' : `★ ${m.valoracionPromedio.toFixed(1)}`}</strong><small>{m.valoracionesTotal} {m.valoracionesTotal === 1 ? 'valoración' : 'valoraciones'}</small></div>
        <div className="metrica"><span>Certificados</span><strong>{m.certificadosEmitidos}</strong><small>emitidos a quienes cumplieron la asistencia</small></div>
      </div>

      <section className="panel">
        <h2>Asistencia por sesión</h2>
        {sesiones.length === 0 ? (
          <p className="nota">Esta capacitación aún no tiene fechas y horarios.</p>
        ) : (
          <>
            <div className="chips">
              {sesiones.map((s, k) => (
                <button key={s.id} type="button" className={`chip ${s.id === sesionId ? 'active' : ''}`} onClick={() => elegirSesion(s)}>
                  Sesión {k + 1}
                </button>
              ))}
            </div>
            <p className="nota">
              {formatoSesion(sesion)} ·{' '}
              {sesion.realizada ? `${sesion.registrados} de ${m.confirmados} registrados, ${sesion.presentes} presentes` : 'aún no inicia'}
            </p>

            {!sesion.realizada && <p className="aviso-simulado">La asistencia se podrá registrar cuando la sesión inicie.</p>}

            {sesion.realizada && confirmados.length === 0 && <p className="nota">No hay participantes con inscripción confirmada.</p>}

            {sesion.realizada && confirmados.length > 0 && (
              <>
                <div className="tabla-wrap">
                  <table className="tabla">
                    <thead><tr><th>Participante</th><th>Asistencia</th></tr></thead>
                    <tbody>
                      {confirmados.map((i) => {
                        const v = valor(i)
                        return (
                          <tr key={i.inscripcionId}>
                            <td><strong>{i.participante.nombreCompleto}</strong><br /><span className="nota">{i.participante.email}</span></td>
                            <td>
                              <div className="toggle-asistencia" role="group" aria-label={`Asistencia de ${i.participante.nombreCompleto}`}>
                                <button type="button" className={v === true ? 'on-presente' : ''} aria-pressed={v === true} onClick={() => marcar(i, true)}>Presente</button>
                                <button type="button" className={v === false ? 'on-ausente' : ''} aria-pressed={v === false} onClick={() => marcar(i, false)}>Ausente</button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
                {aviso && <p className="helper helper-success" role="status">✓ {aviso}</p>}
                <div className="acciones-form acciones-panel">
                  <button type="button" className="btn-sec btn-chico" onClick={() => { setCambios(Object.fromEntries(confirmados.map((i) => [i.inscripcionId, true]))); setAviso('') }}>
                    Marcar todos presentes
                  </button>
                  <button type="button" className="btn-primario btn-chico" disabled={guardando || !hayCambios} onClick={guardar}>
                    {guardando ? 'Guardando…' : 'Guardar asistencia'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>

      <section className="panel">
        <h2>Inscritos</h2>
        {inscritos.length === 0 ? (
          <p className="nota">Aún no hay inscritos en esta capacitación.</p>
        ) : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Participante</th><th>Estado</th><th>Pago</th><th>Asistencia</th><th>Certificado</th></tr></thead>
              <tbody>
                {inscritos.map((i) => (
                  <tr key={i.inscripcionId}>
                    <td><strong>{i.participante.nombreCompleto}</strong><br /><span className="nota">{i.participante.email}</span></td>
                    <td><span className={`badge badge-${i.estado.toLowerCase()}`}>{ETIQUETA_ESTADO[i.estado]}</span></td>
                    <td>
                      {i.pago
                        ? `${soles(i.pago.monto)} · ${i.pago.estado === 'REEMBOLSADO' ? 'reembolsado (simulado)' : `pagado (${i.pago.referencia})`}`
                        : c.precio === 0 ? 'Gratuita' : 'Pendiente'}
                    </td>
                    <td>{i.porcentajeAsistencia === null ? '—' : `${i.presentes} de ${m.sesionesRealizadas} · ${i.porcentajeAsistencia}%`}</td>
                    <td>{i.certificado ? <a href={`/api/certificados/${i.certificado}/pdf`} target="_blank" rel="noreferrer">{i.certificado}</a> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Valoraciones</h2>
        {resenas.length === 0 ? (
          <p className="nota">Aún no hay valoraciones. Los participantes pueden valorar cuando la capacitación termina.</p>
        ) : (
          resenas.map((r, k) => (
            <div className="resena" key={k}>
              <span className="valoracion-linea"><Estrellas valor={r.puntuacion} /> <strong>{r.participante}</strong></span>
              {r.comentario && <p>{r.comentario}</p>}
            </div>
          ))
        )}
      </section>
    </>
  )
}
