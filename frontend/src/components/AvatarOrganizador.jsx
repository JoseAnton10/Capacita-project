import { iniciales } from '../lib/formato.js'

// Foto o logo del organizador; si no tiene, sus iniciales.
export default function AvatarOrganizador({ nombre, fotoUrl, grande = false }) {
  return (
    <span className={`mini-avatar ${grande ? 'avatar-grande' : ''}`} aria-hidden="true">
      {fotoUrl ? <img src={fotoUrl} alt="" loading="lazy" /> : iniciales(nombre)}
    </span>
  )
}
