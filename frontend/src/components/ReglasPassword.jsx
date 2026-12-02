import { reglasPassword } from '../lib/password.js'

// Chips que se marcan a medida que la contraseña cumple cada regla.
export default function ReglasPassword({ valor }) {
  const r = reglasPassword(valor)
  return (
    <div className="rules">
      <span className={`rule ${r.largo ? 'ok' : 'pending'}`}>8+ caracteres</span>
      <span className={`rule ${r.mayuscula ? 'ok' : 'pending'}`}>Una mayúscula</span>
      <span className={`rule ${r.numero ? 'ok' : 'pending'}`}>Un número</span>
      <span className={`rule ${r.simbolo ? 'ok' : 'pending'}`}>Un símbolo</span>
    </div>
  )
}
