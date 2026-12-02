import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import AuthLayout from '../components/AuthLayout.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import ReglasPassword from '../components/ReglasPassword.jsx'
import RoleSelector from '../components/RoleSelector.jsx'
import { passwordValida } from '../lib/password.js'
import { ROLES } from '../lib/roles.js'

// HU-01. Requisitos de diseño: todos los campos inician vacíos, no hay mensajes de error
// al cargar y ningún rol está seleccionado (se resalta al pasar el cursor, se elige con clic).
// El rol Administrador no se ofrece: nadie puede autoasignárselo.
const ROLES_REGISTRO = ROLES.filter((r) => r.valor !== 'ADMINISTRADOR')
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Registro() {
  const { registrarse } = useAuth()
  const navegar = useNavigate()
  const [nombres, setNombres] = useState('')
  const [apellidos, setApellidos] = useState('')
  const [email, setEmail] = useState('')
  const [rol, setRol] = useState('')
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [disponible, setDisponible] = useState(null) // null | true | false
  const [intentado, setIntentado] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const emailValido = REGEX_EMAIL.test(email.trim())
  const passwordCorrecta = passwordValida(password)
  const coinciden = confirmar !== '' && password === confirmar

  // Consulta (con pausa de 400 ms) si el correo ya está registrado.
  useEffect(() => {
    if (!emailValido) return
    const espera = setTimeout(() => {
      api(`/auth/correo-disponible?email=${encodeURIComponent(email.trim())}`)
        .then((d) => setDisponible(d.disponible))
        .catch(() => setDisponible(null))
    }, 400)
    return () => clearTimeout(espera)
  }, [email, emailValido])

  const estadoCorreo = !emailValido ? '' : disponible === true ? 'success' : disponible === false ? 'error' : ''

  async function enviar(e) {
    e.preventDefault()
    setIntentado(true)
    setError('')
    if (!nombres.trim() || !apellidos.trim() || !emailValido || !rol || !passwordCorrecta || !coinciden) return
    if (disponible === false) return
    setEnviando(true)
    try {
      await registrarse({ email, nombres, apellidos, password, rol })
      navegar('/registro-exitoso', { state: { email: email.trim().toLowerCase(), rol } })
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <AuthLayout>
      <form className="register-card" onSubmit={enviar} noValidate>
        <header className="card-header">
          <h2>Crea tu cuenta</h2>
          <p>Empieza a gestionar tus capacitaciones en minutos.</p>
        </header>

        <div className="two-cols">
          <label className="field">
            <span>Nombre</span>
            <span className={`control plain ${intentado && !nombres.trim() ? 'control-error' : ''}`}>
              <input value={nombres} onChange={(e) => setNombres(e.target.value)} placeholder="Ingresa tu nombre" autoComplete="given-name" />
            </span>
          </label>
          <label className="field">
            <span>Apellidos</span>
            <span className={`control plain ${intentado && !apellidos.trim() ? 'control-error' : ''}`}>
              <input value={apellidos} onChange={(e) => setApellidos(e.target.value)} placeholder="Ingresa tus apellidos" autoComplete="family-name" />
            </span>
          </label>
        </div>

        <label className="field">
          <span>Correo electrónico</span>
          <span className={`control ${estadoCorreo ? `control-${estadoCorreo}` : ''} ${intentado && !emailValido ? 'control-error' : ''}`}>
            <img className="control-icon" src="/assets/mail.png" alt="" />
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setDisponible(null) }}
              placeholder="correo@ejemplo.com"
              autoComplete="email"
            />
            {estadoCorreo === 'success' && <span className="success-mark">✓</span>}
          </span>
          {estadoCorreo === 'success' && <span className="helper helper-success"><span>✓</span> Correo disponible</span>}
          {estadoCorreo === 'error' && <span className="helper helper-error"><span className="alert">!</span> Este correo ya está registrado</span>}
          {intentado && !emailValido && <span className="helper helper-error"><span className="alert">!</span> Ingresa un correo válido</span>}
        </label>

        <RoleSelector roles={ROLES_REGISTRO} valor={rol} onChange={setRol} error={intentado && !rol ? 'Selecciona un rol' : ''} />

        <div className="password-group">
          <PasswordInput etiqueta="Contraseña" valor={password} onChange={setPassword} placeholder="Crea una contraseña" autoComplete="new-password" />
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

        {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}

        <button className="submit" type="submit" disabled={enviando}>
          <span>{enviando ? 'Creando cuenta…' : 'Crear cuenta'}</span>
          <img src="/assets/arrow.png" alt="" />
        </button>

        <p className="login-link">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
      </form>
    </AuthLayout>
  )
}
