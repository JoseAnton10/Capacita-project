import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

// Exige sesión (y opcionalmente un rol). Sin sesión envía al login y vuelve después.
export default function RutaProtegida({ roles }) {
  const { usuario, cargando } = useAuth()
  const ubicacion = useLocation()

  if (cargando) return <p className="nota">Cargando…</p>
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />
  return <Outlet />
}
