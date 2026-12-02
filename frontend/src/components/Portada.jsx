import { visualCategoria } from '../lib/formato.js'

// Portada de una capacitación: la imagen que subió el docente o, si no hay, el color e ícono de su categoría.
export default function Portada({ c, grande = false }) {
  const v = visualCategoria(c.categoria)
  const foto = Boolean(c.portadaUrl)
  return (
    <div className={`cover ${grande ? 'cover-grande' : ''} ${foto ? 'cover-foto' : v.portada}`}>
      {foto && <img src={c.portadaUrl} alt={`Portada de ${c.nombre}`} loading="lazy" />}
      {c.categoria && <span className="tag">{c.categoria}</span>}
      {!foto && <span className={`cover-icon ${v.icono}`} />}
    </div>
  )
}
