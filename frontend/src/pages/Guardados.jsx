import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import TarjetaCapacitacion from '../components/TarjetaCapacitacion.jsx'

// Capacitaciones que el estudiante guardó para ver después.
export default function Guardados() {
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/favoritos').then((d) => setLista(d.capacitaciones)).catch((e) => setError(e.message))
  }, [])

  // Al quitar una, desaparece de la lista.
  const cambiarFavorito = (id, valor) => {
    if (!valor) setLista((l) => l.filter((c) => c.id !== id))
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Guardados</h1>
          <p>Las capacitaciones que guardaste para decidir con calma.</p>
        </div>
        {lista && lista.length > 0 && <span className="count">{lista.length} {lista.length === 1 ? 'capacitación' : 'capacitaciones'}</span>}
      </div>

      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {!lista && !error && <p className="nota">Cargando…</p>}

      {lista?.length === 0 && (
        <div className="empty">
          <div className="empty-icon">♡</div>
          <h2>Aún no guardaste capacitaciones</h2>
          <p>Toca el corazón de una capacitación en el <Link to="/">catálogo</Link> para guardarla aquí.</p>
        </div>
      )}

      <div className="course-grid">
        {lista?.map((c) => <TarjetaCapacitacion key={c.id} c={c} onFavorito={cambiarFavorito} />)}
      </div>
    </>
  )
}
