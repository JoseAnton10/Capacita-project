import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'

function Corazon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21s-7.5-4.6-9.6-9.2C.8 8.2 2.7 4.5 6.4 4.5c2.1 0 3.8 1.2 5.6 3.2 1.8-2 3.5-3.2 5.6-3.2 3.7 0 5.6 3.7 4 7.3C19.5 16.4 12 21 12 21z" />
    </svg>
  )
}

// Guardar / quitar una capacitación de "Guardados". Solo los estudiantes guardan; un visitante es llevado
// a iniciar sesión. El cambio se muestra de inmediato y se revierte si la API lo rechaza.
// variante="icono": botón redondo sobre la portada · variante="texto": botón con etiqueta (detalle).
export default function BotonFavorito({ capacitacionId, activo, onCambio, variante = 'icono' }) {
  const { usuario } = useAuth()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const [trabajando, setTrabajando] = useState(false)

  if (usuario && usuario.rol !== 'PARTICIPANTE') return null

  async function alternar(e) {
    e.preventDefault()
    if (!usuario) return navegar('/login', { state: { desde: ubicacion.pathname } })
    if (trabajando) return
    const nuevo = !activo
    setTrabajando(true)
    onCambio(nuevo)
    try {
      await api(`/favoritos/${capacitacionId}`, { method: nuevo ? 'PUT' : 'DELETE' })
    } catch {
      onCambio(!nuevo)
    } finally {
      setTrabajando(false)
    }
  }

  const etiqueta = activo ? 'Quitar de guardados' : 'Guardar para después'
  if (variante === 'texto') {
    return (
      <button type="button" className={`btn-sec bloque btn-favorito-texto ${activo ? 'activo' : ''}`} aria-pressed={activo} onClick={alternar}>
        <Corazon /> {activo ? 'Guardada' : 'Guardar para después'}
      </button>
    )
  }
  return (
    <button type="button" className={`btn-favorito ${activo ? 'activo' : ''}`} aria-pressed={activo} aria-label={etiqueta} title={etiqueta} onClick={alternar}>
      <Corazon />
    </button>
  )
}
