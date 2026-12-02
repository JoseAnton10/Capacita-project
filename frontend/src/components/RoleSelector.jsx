// Selector de rol del diseño: se resalta al pasar el cursor y se selecciona con clic.
export default function RoleSelector({ roles, valor, onChange, error }) {
  return (
    <fieldset className="role-fieldset">
      <legend>Selecciona tu rol</legend>
      <div className="roles">
        {roles.map((r) => (
          <button
            type="button"
            key={r.valor}
            className={`role ${valor === r.valor ? 'selected' : ''}`}
            aria-pressed={valor === r.valor}
            onClick={() => onChange(r.valor)}
          >
            <img src={r.icono} alt="" />
            <span>{r.etiqueta}</span>
          </button>
        ))}
      </div>
      {error && <span className="helper helper-error"><span className="alert">!</span> {error}</span>}
    </fieldset>
  )
}
