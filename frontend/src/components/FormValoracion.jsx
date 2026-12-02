import { useState } from 'react'
import { api } from '../api.js'
import { EstrellasInput } from './Estrellas.jsx'

// Valoración de una capacitación terminada (1 a 5 estrellas y comentario opcional). Se puede editar.
export default function FormValoracion({ inscripcion, onGuardada }) {
  const previa = inscripcion.valoracion
  const [puntuacion, setPuntuacion] = useState(previa?.puntuacion ?? 0)
  const [comentario, setComentario] = useState(previa?.comentario ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setAviso('')
    if (!puntuacion) return setError('Elige una puntuación de 1 a 5.')
    setGuardando(true)
    try {
      await api(`/inscripciones/${inscripcion.id}/valoracion`, { method: 'PUT', body: { puntuacion, comentario } })
      setAviso(previa ? 'Valoración actualizada.' : '¡Gracias por tu valoración!')
      onGuardada()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form className="form-valoracion" onSubmit={guardar}>
      <strong>{previa ? 'Tu valoración' : 'Valora esta capacitación'}</strong>
      <EstrellasInput valor={puntuacion} onChange={(n) => { setPuntuacion(n); setAviso('') }} />
      <textarea
        value={comentario}
        onChange={(e) => { setComentario(e.target.value); setAviso('') }}
        rows={2}
        maxLength={500}
        placeholder="Cuéntanos tu experiencia (opcional)"
        aria-label="Comentario"
      />
      {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}
      {aviso && <p className="helper helper-success" role="status">✓ {aviso}</p>}
      <button className="btn-primario btn-chico alinear-izq" disabled={guardando}>
        {guardando ? 'Guardando…' : previa ? 'Actualizar valoración' : 'Enviar valoración'}
      </button>
    </form>
  )
}
