import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import PerfilPublicoForm from '../components/PerfilPublicoForm.jsx'
import ReglasPassword from '../components/ReglasPassword.jsx'
import { passwordValida } from '../lib/password.js'
import { etiquetaRol } from '../lib/roles.js'

// Administrar el perfil (RF-04): editar nombre y apellidos, y cambiar la contraseña.
// El correo y el rol no se editan (el correo identifica la cuenta).
export default function Perfil() {
  const { usuario, actualizarUsuario } = useAuth()

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Mi perfil</h1>
          <p>Administra tus datos personales y tu contraseña.</p>
        </div>
      </div>
      <div className="perfil-grid">
        <DatosPersonales usuario={usuario} onGuardado={actualizarUsuario} />
        <CambiarPassword />
      </div>
      {usuario.rol === 'CAPACITADOR' && <PerfilPublicoForm usuarioId={usuario.id} />}
    </>
  )
}

function DatosPersonales({ usuario, onGuardado }) {
  const [nombres, setNombres] = useState(usuario.nombres)
  const [apellidos, setApellidos] = useState(usuario.apellidos)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setAviso('')
    setGuardando(true)
    try {
      const { usuario: nuevo } = await api('/auth/perfil', { method: 'PUT', body: { nombres, apellidos } })
      onGuardado(nuevo)
      setNombres(nuevo.nombres)
      setApellidos(nuevo.apellidos)
      setAviso('Datos actualizados.')
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form className="panel formulario-grande" onSubmit={guardar}>
      <h2>Datos personales</h2>
      <div className="dos-cols">
        <label className="field">
          <span>Nombre</span>
          <span className="control plain"><input value={nombres} onChange={(e) => { setNombres(e.target.value); setAviso('') }} required /></span>
        </label>
        <label className="field">
          <span>Apellidos</span>
          <span className="control plain"><input value={apellidos} onChange={(e) => { setApellidos(e.target.value); setAviso('') }} required /></span>
        </label>
      </div>
      <label className="field">
        <span>Correo electrónico</span>
        <span className="control plain"><input value={usuario.email} disabled /></span>
        <span className="nota">El correo identifica tu cuenta y no se puede cambiar.</span>
      </label>
      <label className="field">
        <span>Rol</span>
        <span className="control plain"><input value={etiquetaRol(usuario.rol)} disabled /></span>
      </label>
      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {aviso && <p className="helper helper-success" role="status">✓ {aviso}</p>}
      <div className="acciones-form">
        <button className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
      </div>
    </form>
  )
}

function CambiarPassword() {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const coinciden = confirmar !== '' && nueva === confirmar

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setAviso('')
    if (!passwordValida(nueva)) return setError('La nueva contraseña no cumple las reglas.')
    if (!coinciden) return setError('Las contraseñas nuevas no coinciden.')
    setGuardando(true)
    try {
      await api('/auth/cambiar-password', { method: 'POST', body: { actual, nueva } })
      setActual(''); setNueva(''); setConfirmar('')
      setAviso('Contraseña actualizada.')
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form className="panel formulario-grande" onSubmit={guardar} noValidate>
      <h2>Cambiar contraseña</h2>
      <PasswordInput etiqueta="Contraseña actual" valor={actual} onChange={setActual} placeholder="Tu contraseña actual" autoComplete="current-password" />
      <div className="password-group">
        <PasswordInput etiqueta="Nueva contraseña" valor={nueva} onChange={setNueva} placeholder="Crea una contraseña" autoComplete="new-password" />
        <ReglasPassword valor={nueva} />
      </div>
      <PasswordInput
        etiqueta="Confirmar nueva contraseña"
        valor={confirmar}
        onChange={setConfirmar}
        placeholder="Repite la nueva contraseña"
        autoComplete="new-password"
        estado={confirmar === '' ? '' : coinciden ? 'success' : 'error'}
      />
      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {aviso && <p className="helper helper-success" role="status">✓ {aviso}</p>}
      <div className="acciones-form">
        <button className="btn-primario" disabled={guardando || !actual}>{guardando ? 'Guardando…' : 'Cambiar contraseña'}</button>
      </div>
    </form>
  )
}
