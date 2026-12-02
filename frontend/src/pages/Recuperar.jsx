import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import AuthLayout from '../components/AuthLayout.jsx'

// HU-04 (propuesta): pide el correo y la plataforma envía un enlace de un solo uso.
// No hay correo real: en desarrollo el "correo" se muestra aquí mismo (CORREO_SIMULADO).
export default function Recuperar() {
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState(null)

  async function enviar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      setResultado(await api('/auth/recuperar', { method: 'POST', body: { email } }))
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
          <h2>Recupera tu contraseña</h2>
          <p>Ingresa tu correo y te enviaremos un enlace para crear una nueva.</p>
        </header>

        <label className="field">
          <span>Correo electrónico</span>
          <span className="control">
            <img className="control-icon" src="/assets/mail.png" alt="" />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" autoComplete="email" required />
          </span>
        </label>

        {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}

        {resultado && (
          <div role="status" className="aviso-recuperacion">
            <p className="helper helper-success"><span>✓</span> {resultado.mensaje}</p>
            {resultado.correoSimulado && (
              <div className="aviso-simulado">
                <strong>Correo simulado (solo desarrollo)</strong>
                <span>Para: {resultado.correoSimulado.para}</span>
                <Link to={new URL(resultado.correoSimulado.enlace).pathname}>Restablecer mi contraseña →</Link>
              </div>
            )}
          </div>
        )}

        <button className="submit" type="submit" disabled={enviando}>
          <span>{enviando ? 'Enviando…' : 'Enviar enlace'}</span>
          <img src="/assets/arrow.png" alt="" />
        </button>

        <p className="register-link">¿La recordaste? <Link to="/login">Inicia sesión</Link></p>
      </form>
    </AuthLayout>
  )
}
