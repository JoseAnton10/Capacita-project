import { Link, Navigate, useLocation } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.jsx'
import { etiquetaRol } from '../lib/roles.js'

export default function RegistroExitoso() {
  const { state } = useLocation()
  // Si se abre directamente (sin haberse registrado), vuelve al formulario.
  if (!state?.email) return <Navigate to="/registro" replace />

  return (
    <AuthLayout>
      <article className="success-card">
        <header className="success-header">
          <div className="success-badge"><span>✓</span></div>
          <h2>¡Cuenta creada con éxito!</h2>
          <p>
            Te registraste como {etiquetaRol(state.rol)}. Ya puedes iniciar sesión con tu correo{' '}
            <strong>{state.email}</strong>.
          </p>
        </header>

        <div className="success-banner">
          <span className="banner-icon">✓</span>
          <span>Registro confirmado</span>
        </div>

        <Link className="primary" to="/login">
          <span>Ir a iniciar sesión</span>
          <img src="/assets/arrow.png" alt="" />
        </Link>
      </article>
    </AuthLayout>
  )
}
