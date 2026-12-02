import { useEffect, useState } from 'react'
import { api } from '../api.js'

// Panel de marca (izquierda) + contenido (derecha) de las pantallas de acceso.
export default function AuthLayout({ children }) {
  const [cifras, setCifras] = useState(null)

  // Cifras reales del catálogo (no inventadas).
  useEffect(() => {
    api('/capacitaciones')
      .then((d) => setCifras({
        cursos: d.capacitaciones.length,
        cupos: d.capacitaciones.reduce((t, c) => t + c.cuposDisponibles, 0),
      }))
      .catch(() => {})
  }, [])

  return (
    <main className="screen">
      <section className="brand-panel">
        <div className="decor decor-top" />
        <div className="decor decor-bottom" />

        <div className="brand-logo">
          <span className="brand-logo-box"><img src="/assets/logo.png" alt="" /></span>
          <span>Capacita</span>
        </div>

        <div className="brand-copy">
          <h1>Aprende, enseña y<br />gestiona capacitaciones<br />en un solo lugar.</h1>
          <p>Una plataforma pensada para estudiantes, docentes y<br />administradores que quieren crecer con orden y claridad.</p>
          <ul>
            {[
              'Catálogo con búsqueda y filtros en tiempo real',
              'Roles con accesos adaptados a cada perfil',
              'Tu perfil y tus datos siempre actualizados',
            ].map((t) => (
              <li key={t}>
                <span className="benefit-dot"><img src="/assets/check.png" alt="" /></span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="stats">
          <div className="stat"><strong>{cifras ? cifras.cursos : '—'}</strong><span>capacitaciones activas</span></div>
          <div className="stat"><strong>{cifras ? cifras.cupos : '—'}</strong><span>cupos disponibles</span></div>
        </div>
      </section>

      <section className="form-area">{children}</section>
    </main>
  )
}
