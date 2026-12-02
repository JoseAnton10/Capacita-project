import { useState } from 'react'

// Campo de contraseña con candado y botón de ojo (mostrar / ocultar), como en el diseño.
export default function PasswordInput({ etiqueta, valor, onChange, placeholder, autoComplete, estado, children }) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="field">
      <span>{etiqueta}</span>
      <span className={`control ${estado ? `control-${estado}` : ''}`}>
        <img className="control-icon" src="/assets/lock.png" alt="" />
        <input
          type={visible ? 'text' : 'password'}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="icon-button"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => setVisible((v) => !v)}
        >
          <img src="/assets/eye.png" alt="" />
        </button>
      </span>
      {children}
    </label>
  )
}
