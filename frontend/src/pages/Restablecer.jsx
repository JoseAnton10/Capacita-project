import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api.js'
import AuthLayout from '../components/AuthLayout.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import ReglasPassword from '../components/ReglasPassword.jsx'
import { passwordValida } from '../lib/password.js'

// Destino del enlace de recuperación: valida el token y permite crear la nueva contraseña.
export default function Restablecer() {
  const { token } = useParams()
  const [estado, setEstado] = useState('verificando') // verificando | valido | invalido | listo
  const [mensajeError, setMensajeError] = useState('')
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [intentado, setIntentado] = useState(false)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    api(`/auth/restablecer/${encodeURIComponent(token)}`)
      .then(() => setEstado('valido'))
      .catch((e) => { setMensajeError(e.message); setEstado('invalido') })
  }, [token])

  const coinciden = confirmar !== '' && password === confirmar

  async function enviar(e) {
    e.preventDefault()
    setIntentado(true)
    setMensajeError('')
    if (!passwordValida(password) || !coinciden) return
    setEnviando(true)
    try {
      await api('/auth/restablecer', { method: 'POST', body: { token, password } })
      setEstado('listo')
    } catch (err) {
      setMensajeError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <AuthLayout>
      {estado === 'verificando' && <p className="nota">Verificando enlace…</p>}

      {estado === 'invalido' && (
        <div className="login-card">
          <header className="card-header">
            <h2>Enlace no válido</h2>
            <p>{mensajeError}</p>
          </header>
          <Link className="submit" to="/recuperar"><span>Solicitar un enlace nuevo</span></Link>
        </div>
      )}

      {estado === 'listo' && (
        <div className="login-card">
          <header className="card-header">
            <h2>Contraseña restablecida</h2>
            <p>Ya puedes iniciar sesión con tu nueva contraseña.</p>
          </header>
          <Link className="submit" to="/login"><span>Ir a iniciar sesión</span></Link>
        </div>
      )}

      {estado === 'valido' && (
        <form className="login-card" onSubmit={enviar} noValidate>
          <header className="card-header">
            <h2>Crea una nueva contraseña</h2>
            <p>Elige una contraseña segura que no uses en otros sitios.</p>
          </header>

          <div className="password-group">
            <PasswordInput etiqueta="Nueva contraseña" valor={password} onChange={setPassword} placeholder="Crea una contraseña" autoComplete="new-password" />
            <ReglasPassword valor={password} />
          </div>

          <PasswordInput
            etiqueta="Confirmar contraseña"
            valor={confirmar}
            onChange={setConfirmar}
            placeholder="Repite tu contraseña"
            autoComplete="new-password"
            estado={confirmar === '' ? '' : coinciden ? 'success' : 'error'}
          >
            {confirmar !== '' && (coinciden
              ? <span className="helper helper-success"><span>✓</span> Las contraseñas coinciden</span>
              : <span className="helper helper-error"><span className="alert">!</span> Las contraseñas no coinciden</span>)}
          </PasswordInput>

          {intentado && !passwordValida(password) && <p className="helper helper-error" role="alert"><span className="alert">!</span> La contraseña no cumple las reglas.</p>}
          {mensajeError && <p className="helper helper-error" role="alert"><span className="alert">!</span> {mensajeError}</p>}

          <button className="submit" type="submit" disabled={enviando}>
            <span>{enviando ? 'Guardando…' : 'Restablecer contraseña'}</span>
            <img src="/assets/arrow.png" alt="" />
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
