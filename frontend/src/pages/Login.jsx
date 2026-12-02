import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import AuthLayout from '../components/AuthLayout.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import RoleSelector from '../components/RoleSelector.jsx'
import { ROLES } from '../lib/roles.js'

// HU-02. Como en el diseño, "Estudiante" viene seleccionado; el rol debe coincidir con el de la cuenta.
export default function Login() {
  const { iniciarSesion } = useAuth()
  const navegar = useNavigate()
  const { state } = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rol, setRol] = useState('PARTICIPANTE')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await iniciarSesion(email, password, rol)
      navegar(state?.desde ?? '/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <AuthLayout>
      <form className="login-card" onSubmit={enviar}>
        <header className="card-header">
          <h2>Bienvenido de nuevo</h2>
          <p>Ingresa con tu cuenta para continuar.</p>
        </header>

        <label className="field">
          <span>Correo electrónico</span>
          <span className="control">
            <img className="control-icon" src="/assets/mail.png" alt="" />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" autoComplete="email" required />
          </span>
        </label>

        <div className="password-block">
          <PasswordInput etiqueta="Contraseña" valor={password} onChange={setPassword} placeholder="Ingresa tu contraseña" autoComplete="current-password" />
          <Link to="/recuperar" className="forgot">¿Olvidaste tu contraseña?</Link>
        </div>

        <RoleSelector roles={ROLES} valor={rol} onChange={setRol} />

        {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}

        <button className="submit" type="submit" disabled={enviando}>
          <span>{enviando ? 'Ingresando…' : 'Iniciar sesión'}</span>
          <img src="/assets/arrow.png" alt="" />
        </button>

        <p className="register-link">¿No tienes cuenta? <Link to="/registro">Regístrate</Link></p>
      </form>
    </AuthLayout>
  )
}
