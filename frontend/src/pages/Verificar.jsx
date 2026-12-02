import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { horas } from '../lib/formato.js'

const fecha = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })

// Verificación pública de certificados (RF-17): cualquiera con el código (o el QR) puede comprobarlo.
export default function Verificar() {
  const { codigo } = useParams()
  const navegar = useNavigate()
  const [entrada, setEntrada] = useState(codigo ?? '')
  const [resultado, setResultado] = useState(null) // { valido, ...datos } | { valido:false, error }
  const [cargando, setCargando] = useState(Boolean(codigo))

  useEffect(() => {
    if (!codigo) return
    let vigente = true
    api(`/certificados/verificar/${encodeURIComponent(codigo)}`)
      .then((d) => vigente && setResultado(d))
      .catch((e) => vigente && setResultado({ valido: false, error: e.message }))
      .finally(() => vigente && setCargando(false))
    return () => { vigente = false }
  }, [codigo])

  function buscar(e) {
    e.preventDefault()
    const limpio = entrada.trim()
    if (!limpio) return
    setCargando(true)
    setResultado(null)
    navegar(`/verificar/${encodeURIComponent(limpio.toUpperCase())}`)
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Verificar certificado</h1>
          <p>Ingresa el código que aparece en el certificado, o escanea su QR.</p>
        </div>
      </div>

      <div className="verificacion">
        <form className="panel form-codigo" onSubmit={buscar}>
          <label className="field">
            <span>Código de verificación</span>
            <span className="control plain"><input value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder="CAP-XXXXXXXXXX" /></span>
          </label>
          <button className="btn-primario" disabled={!entrada.trim()}>Verificar</button>
        </form>

        {cargando && <p className="nota">Verificando…</p>}

        {resultado?.valido === false && (
          <section className="panel" role="alert">
            <span className="sello sello-invalido">✕ Certificado no válido</span>
            <p className="nota">{resultado.error}</p>
          </section>
        )}

        {resultado?.valido && (
          <section className="panel" role="status">
            <span className="sello sello-valido">✓ Certificado válido</span>
            <dl>
              <dt>Participante</dt><dd>{resultado.participante}</dd>
              <dt>Capacitación</dt><dd>{resultado.capacitacion}</dd>
              <dt>Dictada por</dt><dd>{resultado.organizador}</dd>
              <dt>Duración</dt><dd>{horas(resultado.horas)}</dd>
              <dt>Periodo</dt><dd>{fecha.format(new Date(resultado.desde))} – {fecha.format(new Date(resultado.hasta))}</dd>
              <dt>Asistencia</dt><dd>{resultado.porcentajeAsistencia} %</dd>
              <dt>Emitido el</dt><dd>{fecha.format(new Date(resultado.emitidoEn))}</dd>
              <dt>Código</dt><dd>{resultado.codigo}</dd>
            </dl>
          </section>
        )}
      </div>
    </>
  )
}
