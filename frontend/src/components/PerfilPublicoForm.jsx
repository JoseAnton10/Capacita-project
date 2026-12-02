import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, subirArchivo } from '../api.js'
import AvatarOrganizador from './AvatarOrganizador.jsx'

const TIPOS_FOTO = ['image/jpeg', 'image/png']
const MAX_FOTO = 2 * 1024 * 1024

// Perfil público del capacitador: lo que ven los estudiantes en su página (tipo, nombre de la institución,
// presentación y foto o logo). La foto se sube al elegirla; el resto se guarda con el botón.
export default function PerfilPublicoForm({ usuarioId }) {
  const [perfil, setPerfil] = useState(null)
  const [tipo, setTipo] = useState('PERSONA')
  const [institucion, setInstitucion] = useState('')
  const [biografia, setBiografia] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const inputFoto = useRef(null)

  function aplicar(p) {
    setPerfil(p)
    setTipo(p.tipoOrganizador)
    setInstitucion(p.nombreOrganizacion ?? '')
    setBiografia(p.biografia ?? '')
  }

  useEffect(() => {
    api('/organizadores/yo').then((d) => aplicar(d.perfil)).catch((e) => setError(e.message))
  }, [])

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setAviso('')
    setGuardando(true)
    try {
      const { perfil: nuevo } = await api('/organizadores/yo', {
        method: 'PUT',
        body: { tipoOrganizador: tipo, nombreOrganizacion: institucion, biografia },
      })
      aplicar(nuevo)
      setAviso('Perfil público actualizado.')
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  async function elegirFoto(archivo) {
    setError('')
    setAviso('')
    if (!archivo) return
    if (!TIPOS_FOTO.includes(archivo.type)) return setError('La imagen debe ser JPG o PNG.')
    if (archivo.size > MAX_FOTO) return setError('La imagen supera el máximo de 2 MB.')
    setSubiendo(true)
    try {
      const { perfil: nuevo } = await subirArchivo('/organizadores/yo/foto', archivo)
      setPerfil((p) => ({ ...p, fotoUrl: nuevo.fotoUrl }))
      setAviso('Foto actualizada.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubiendo(false)
      if (inputFoto.current) inputFoto.current.value = ''
    }
  }

  async function quitarFoto() {
    setError('')
    setAviso('')
    try {
      await api('/organizadores/yo/foto', { method: 'DELETE' })
      setPerfil((p) => ({ ...p, fotoUrl: null }))
      setAviso('Foto eliminada.')
    } catch (err) {
      setError(err.message)
    }
  }

  if (!perfil) return error ? <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p> : <p className="nota">Cargando perfil público…</p>

  const nombreVista = tipo === 'INSTITUCION' && institucion.trim() ? institucion.trim() : `${perfil.nombres} ${perfil.apellidos}`

  return (
    <form className="panel formulario-grande perfil-publico" onSubmit={guardar}>
      <div className="perfil-publico-cab">
        <h2>Perfil público</h2>
        <Link className="btn-sec btn-chico" to={`/organizadores/${usuarioId}`}>Ver mi página pública</Link>
      </div>
      <p className="nota">Los estudiantes ven esta información en tu página y en tus capacitaciones. Tu correo nunca se muestra.</p>

      <div className="foto-perfil">
        <AvatarOrganizador nombre={nombreVista} fotoUrl={perfil.fotoUrl} grande />
        <div className="foto-perfil-acciones">
          <label className={`btn-sec btn-chico ${subiendo ? 'deshabilitado' : ''}`}>
            {subiendo ? 'Subiendo…' : perfil.fotoUrl ? 'Cambiar foto' : 'Subir foto o logo'}
            <input ref={inputFoto} type="file" accept="image/jpeg,image/png" disabled={subiendo} onChange={(e) => elegirFoto(e.target.files?.[0])} />
          </label>
          {perfil.fotoUrl && <button type="button" className="btn-sec btn-chico" onClick={quitarFoto}>Quitar</button>}
          <span className="nota">JPG o PNG, máximo 2 MB. Se ve mejor cuadrada.</span>
        </div>
      </div>

      <div className="dos-cols">
        <label className="field">
          <span>Eres</span>
          <span className="control plain">
            <select value={tipo} onChange={(e) => { setTipo(e.target.value); setAviso('') }}>
              <option value="PERSONA">Docente independiente</option>
              <option value="INSTITUCION">Institución o empresa</option>
            </select>
          </span>
        </label>
        {tipo === 'INSTITUCION' && (
          <label className="field">
            <span>Nombre de la institución</span>
            <span className="control plain"><input value={institucion} maxLength={100} onChange={(e) => { setInstitucion(e.target.value); setAviso('') }} placeholder="Ej. Centro de Formación Andino" required /></span>
          </label>
        )}
      </div>

      <label className="field">
        <span>Presentación <small>(opcional) · {biografia.length}/600</small></span>
        <textarea value={biografia} maxLength={600} rows={4} onChange={(e) => { setBiografia(e.target.value); setAviso('') }} placeholder="Cuenta tu experiencia y qué pueden esperar de tus capacitaciones." />
      </label>

      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {aviso && <p className="helper helper-success" role="status">✓ {aviso}</p>}
      <div className="acciones-form">
        <button className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar perfil público'}</button>
      </div>
    </form>
  )
}
