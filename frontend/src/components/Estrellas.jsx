// Estrellas de solo lectura: "★★★★☆" con el promedio redondeado.
export function Estrellas({ valor }) {
  const llenas = Math.round(valor)
  return (
    <span className="estrellas" role="img" aria-label={`${valor} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= llenas ? 'llena' : ''}>★</span>)}
    </span>
  )
}

// Selector de 1 a 5 estrellas.
export function EstrellasInput({ valor, onChange }) {
  return (
    <div className="estrellas estrellas-input" role="group" aria-label="Puntuación">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" className={n <= valor ? 'llena' : ''} aria-pressed={n === valor} aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`} onClick={() => onChange(n)}>
          ★
        </button>
      ))}
    </div>
  )
}
