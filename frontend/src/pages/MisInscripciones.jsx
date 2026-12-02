import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import FormValoracion from '../components/FormValoracion.jsx'
import { formatoSesion, haySesionesPorVenir, soles } from '../lib/formato.js'

const ETIQUETA_ESTADO = { PENDIENTE: 'Pago pendiente', CONFIRMADA: 'Confirmada', CANCELADA: 'Cancelada' }

// Sesiones ya realizadas, las que el participante asistió, y si la capacitación ya inició.
function resumenAsistencia(inscripcion) {
  const ahora = new Date()
  const realizadas = inscripcion.capacitacion.sesiones.filter((s) => new Date(s.inicio) <= ahora)
  const ids = new Set(realizadas.map((s) => s.id))
  return {
    realizadas: realizadas.length,
    presentes: inscripcion.asistencias.filter((a) => a.presente && ids.has(a.sesionId)).length,
    iniciada: realizadas.length > 0,
  }
}

export default function MisInscripciones() {
  const [inscripciones, setInscripciones] = useState(null)
  const [error, setError] = useState('')
  const [trabajando, setTrabajando] = useState(null)

  const cargar = useCallback(() => {
    api('/inscripciones').then((d) => setInscripciones(d.inscripciones)).catch((e) => setError(e.message))
  }, [])
  useEffect(() => { cargar() }, [cargar])

  async function cancelar(i) {
    if (!window.confirm('¿Cancelar esta inscripción?')) return
    try {
      await api(`/inscripciones/${i.id}/cancelar`, { method: 'POST' })
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  async function obtenerCertificado(i) {
    setTrabajando(i.id)
    setError('')
    try {
      await api(`/inscripciones/${i.id}/certificado`, { method: 'POST' })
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
          <h1>Mis inscripciones</h1>
          <p>Consulta el estado de tus inscripciones, pagos, certificados y valoraciones.</p>
        </div>
      </div>

      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {!inscripciones && !error && <p className="nota">Cargando…</p>}

      {inscripciones?.length === 0 && (
        <div className="empty">
          <div className="empty-icon">☰</div>
          <h2>Aún no tienes inscripciones</h2>
          <p><Link to="/">Explora el catálogo</Link> y reserva tu primer cupo.</p>
        </div>
      )}

      <div className="lista-filas">
        {inscripciones?.map((i) => {
          const sesiones = i.capacitacion.sesiones
          const { realizadas, presentes, iniciada } = resumenAsistencia(i)
          const p = i.progreso
          return (
            <article className="fila-tarjeta" key={i.id}>
              <div className="fila-info">
                <Link to={`/capacitaciones/${i.capacitacion.id}`} className="fila-titulo">{i.capacitacion.nombre}</Link>
                <span className="nota">{i.capacitacion.organizador} · {i.capacitacion.direccion}</span>
                {sesiones[0] && <span className="nota">🗓️ {formatoSesion(sesiones[0])}{sesiones.length > 1 && ` (+${sesiones.length - 1} más)`}</span>}
                {i.estado === 'CONFIRMADA' && realizadas > 0 && (
                  <span className="nota">✔ Asistencia: {presentes} de {realizadas} {realizadas === 1 ? 'sesión realizada' : 'sesiones realizadas'}</span>
                )}
              </div>
              <div className="fila-estado">
                <span className={`badge badge-${i.estado.toLowerCase()}`}>{ETIQUETA_ESTADO[i.estado]}</span>
                <span className="nota">
                  {i.pago ? `${soles(i.pago.monto)} · ${i.pago.estado === 'REEMBOLSADO' ? 'reembolsado (simulado)' : `pagado (${i.pago.referencia})`}` : soles(i.capacitacion.precio)}
                </span>
              </div>
              <div className="fila-acciones">
                {i.estado === 'PENDIENTE' && <Link className="btn-primario btn-chico" to={`/capacitaciones/${i.capacitacion.id}`}>Pagar</Link>}
                {i.estado !== 'CANCELADA' && haySesionesPorVenir(sesiones) && (
                  <a className="btn-sec btn-chico" href={`/api/capacitaciones/${i.capacitacion.id}/calendario.ics`} download>Agregar al calendario</a>
                )}
                {i.estado !== 'CANCELADA' && !iniciada && <button className="btn-peligro btn-chico" onClick={() => cancelar(i)}>Cancelar</button>}
              </div>

              {p.terminada && i.estado === 'CONFIRMADA' && (
                <div className="fila-extra">
                  <div className="bloque-certificado">
                    <strong>Certificado</strong>
                    {i.certificado ? (
                      <>
                        <p className="nota">Código de verificación: <strong>{i.certificado.codigoVerificacion}</strong></p>
                        <div className="fila-acciones">
                          <a className="btn-primario btn-chico" href={`/api/certificados/${i.certificado.codigoVerificacion}/pdf`} target="_blank" rel="noreferrer">Descargar PDF</a>
                          <Link className="btn-sec btn-chico" to={`/verificar/${i.certificado.codigoVerificacion}`}>Ver verificación</Link>
                        </div>
                      </>
                    ) : p.certificable ? (
                      <>
                        <p className="nota">Cumpliste la asistencia requerida ({p.porcentajeAsistencia} %). Ya puedes obtener tu certificado.</p>
                        <button className="btn-primario btn-chico alinear-izq" disabled={trabajando === i.id} onClick={() => obtenerCertificado(i)}>
                          {trabajando === i.id ? 'Generando…' : 'Obtener certificado'}
                        </button>
                      </>
                    ) : (
                      <p className="nota">Para el certificado se requiere al menos {p.minimoCertificado} % de asistencia; tuviste {p.porcentajeAsistencia} %.</p>
                    )}
                  </div>
                  <FormValoracion inscripcion={i} onGuardada={cargar} />
                </div>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
