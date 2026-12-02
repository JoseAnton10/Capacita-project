import { useState } from 'react'

// Copiar el enlace, compartir por WhatsApp y (en móviles) el menú de compartir del sistema.
export default function Compartir({ titulo, url }) {
  const [copiado, setCopiado] = useState(false)
  const [fallo, setFallo] = useState(false)

  async function copiar() {
    setFallo(false)
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
    } catch {
      setFallo(true) // el navegador bloqueó el portapapeles: se muestra el enlace para copiarlo a mano
    }
  }

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${titulo}\n${url}`)}`
  const nativo = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  return (
    <div className="compartir">
      <span className="compartir-titulo">Compartir</span>
      <div className="compartir-botones">
        <button type="button" className="btn-sec btn-chico" onClick={copiar}>{copiado ? '✓ Enlace copiado' : '🔗 Copiar enlace'}</button>
        <a className="btn-sec btn-chico" href={whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
        {nativo && (
          <button type="button" className="btn-sec btn-chico" onClick={() => navigator.share({ title: titulo, url }).catch(() => {})}>Más…</button>
        )}
      </div>
      {fallo && <input className="compartir-enlace" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Enlace de la capacitación" />}
    </div>
  )
}
