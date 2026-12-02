import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import AvatarOrganizador from '../components/AvatarOrganizador.jsx'
import { Estrellas } from '../components/Estrellas.jsx'
import TarjetaCapacitacion from '../components/TarjetaCapacitacion.jsx'

// Perfil público de un capacitador o institución: quién es, su reputación y sus capacitaciones publicadas.
export default function Organizador() {
  const { id } = useParams()
  const { usuario, cargando: cargandoSesion } = useAuth()
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  // Espera a conocer la sesión para traer bien los "guardados" de las tarjetas.
  useEffect(() => {
    if (cargandoSesion) return
    api(`/organizadores/${id}`)
      .then((d) => { setDatos(d); setError('') })
      .catch((e) => { setDatos(null); setError(e.message) })
  }, [id, usuario?.id, cargandoSesion])

  const cambiarFavorito = (cid, valor) =>
    setDatos((d) => ({ ...d, capacitaciones: d.capacitaciones.map((c) => (c.id === cid ? { ...c, favorito: valor } : c)) }))

  if (error) {
    return (
      <>
        <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>
        <Link to="/" className="enlace-volver">← Volver al catálogo</Link>
      </>
    )
  }
  if (!datos) return <p className="nota">Cargando…</p>

  const { organizador: o, capacitaciones, resenas } = datos
  const m = o.metricas
  const esMio = usuario?.rol === 'CAPACITADOR' && usuario.id === o.id

  return (
    <>
      <Link to="/" className="enlace-volver">← Volver al catálogo</Link>

      <section className="panel organizador-cab">
        <AvatarOrganizador nombre={o.nombre} fotoUrl={o.fotoUrl} grande />
        <div className="organizador-info">
          <span className="pill">{o.tipo === 'INSTITUCION' ? 'Institución' : 'Docente'}</span>
          <h1>{o.nombre}</h1>
          <p className="nota">En Capacita desde {new Date(o.miembroDesde).getFullYear()}</p>
          {o.biografia
            ? <p className="preformateado">{o.biografia}</p>
            : esMio && <p className="nota">Aún no escribiste tu presentación. Agrégala en tu perfil para dar más confianza.</p>}
        </div>
        {esMio && <Link className="btn-sec btn-chico" to="/perfil">Editar mi perfil</Link>}
      </section>

      <div className="metricas">
        <div className="metrica"><span>Capacitaciones publicadas</span><strong>{m.cursosPublicados}</strong></div>
        <div className="metrica"><span>Ya dictadas</span><strong>{m.cursosDictados}</strong><small>Capacitaciones terminadas</small></div>
        <div className="metrica"><span>Estudiantes inscritos</span><strong>{m.estudiantes}</strong><small>Personas distintas con inscripción confirmada</small></div>
        <div className="metrica">
          <span>Valoración</span>
          <strong>{m.valoracionPromedio == null ? '—' : `★ ${m.valoracionPromedio.toFixed(1)}`}</strong>
          <small>{m.valoraciones === 0 ? 'Aún sin valoraciones' : `${m.valoraciones} ${m.valoraciones === 1 ? 'valoración' : 'valoraciones'}`}</small>
        </div>
      </div>

      <h2 className="subtitulo">Capacitaciones</h2>
      {capacitaciones.length === 0
        ? <p className="nota">Por ahora no tiene capacitaciones publicadas.</p>
        : <div className="course-grid">{capacitaciones.map((c) => <TarjetaCapacitacion key={c.id} c={c} onFavorito={cambiarFavorito} />)}</div>}

      <section className="panel">
        <h2>Valoraciones recientes</h2>
        {resenas.length === 0 ? (
          <p className="nota">Aún no hay valoraciones. Solo quienes completan una capacitación pueden valorarla.</p>
        ) : (
          resenas.map((r, k) => (
            <div className="resena" key={k}>
              <span className="valoracion-linea"><Estrellas valor={r.puntuacion} /> <strong>{r.autor}</strong> · <Link to={`/capacitaciones/${r.capacitacion.id}`}>{r.capacitacion.nombre}</Link></span>
              {r.comentario && <p>{r.comentario}</p>}
            </div>
          ))
        )}
      </section>
    </>
  )
}
