import { Link } from 'react-router-dom'
import { NIVELES, horas, soles } from '../lib/formato.js'
import AvatarOrganizador from './AvatarOrganizador.jsx'
import BotonFavorito from './BotonFavorito.jsx'
import Portada from './Portada.jsx'

// Tarjeta de una capacitación (catálogo, "Guardados" y perfil del organizador).
// onFavorito(id, valor) avisa al padre del cambio.
export default function TarjetaCapacitacion({ c, onFavorito }) {
  return (
    <article className="course-card">
      <Portada c={c} />
      <BotonFavorito capacitacionId={c.id} activo={Boolean(c.favorito)} onCambio={(valor) => onFavorito(c.id, valor)} />
      <div className="card-body">
        <h2 title={c.nombre}>{c.nombre}</h2>
        {c.resumen && <p className="resumen-tarjeta">{c.resumen}</p>}
        <div className="teacher">
          <Link to={`/organizadores/${c.organizadorId}`} className="teacher-enlace">
            <AvatarOrganizador nombre={c.organizador} fotoUrl={c.organizadorFotoUrl} />
            <span>{c.organizador}</span>
          </Link>
        </div>
        <div className="meta">
          <span>◷ {horas(c.duracionHoras)}</span>
          <span className="pill">{NIVELES[c.nivel]}</span>
          {c.ciudad && <span>📍 {c.ciudad}</span>}
          {c.valoraciones > 0 && <span title={`${c.valoraciones} valoraciones`}>★ {c.valoracionPromedio.toFixed(1)}</span>}
        </div>
        <div className="precio-cupos">
          <strong>{soles(c.precio)}</strong>
          <span className={c.cuposDisponibles === 0 ? 'agotado' : ''}>
            {c.cuposDisponibles === 0 ? 'Sin cupos' : `${c.cuposDisponibles} cupos`}
          </span>
        </div>
        <Link className="secondary" to={`/capacitaciones/${c.id}`}>Ver detalles <span>→</span></Link>
      </div>
    </article>
  )
}
