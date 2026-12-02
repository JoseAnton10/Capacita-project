import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { etiquetaRol } from '../lib/roles.js'
import { iniciales } from '../lib/formato.js'

// Estructura del diseño del catálogo: barra lateral + barra superior + contenido.
export default function AppShell() {
  const { usuario, cargando, cerrarSesion } = useAuth()
  const navegar = useNavigate()
  const [menu, setMenu] = useState(false)

  const salir = () => {
    cerrarSesion()
    setMenu(false)
    navegar('/')
  }

  const nombreCompleto = usuario ? `${usuario.nombres} ${usuario.apellidos}` : ''

  return (
    <main className="app">
      <aside className="sidebar">
        <div>
          <Link to="/" className="logo">
            <span className="logo-box"><img src="/assets/logo.png" alt="" /></span>
            <span>Capacita</span>
          </Link>

          <nav className="nav">
            <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <span className="nav-icon grid-icon" /><span>Capacitaciones</span>
            </NavLink>
            {usuario?.rol === 'PARTICIPANTE' && (
              <NavLink to="/mis-inscripciones" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <span className="nav-icon user-icon" /><span>Mis inscripciones</span>
              </NavLink>
            )}
            {usuario?.rol === 'PARTICIPANTE' && (
              <NavLink to="/guardados" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <span className="nav-icon grid-icon" /><span>Guardados</span>
              </NavLink>
            )}
            {usuario?.rol === 'CAPACITADOR' && (
              <NavLink to="/mis-capacitaciones" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <span className="nav-icon user-icon" /><span>Mis capacitaciones</span>
              </NavLink>
            )}
            {usuario?.rol === 'ADMINISTRADOR' && (
              <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <span className="nav-icon user-icon" /><span>Administración</span>
              </NavLink>
            )}
            <NavLink to="/verificar" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <span className="nav-icon grid-icon" /><span>Verificar certificado</span>
            </NavLink>
          </nav>
        </div>

        {usuario && (
          <div className="role-card">
            <span>Rol activo</span>
            <strong>{etiquetaRol(usuario.rol)}</strong>
          </div>
        )}
      </aside>

      <section className="main">
        <header className="topbar">
          <h3>{usuario ? `Hola, ${usuario.nombres}` : 'Bienvenido a Capacita'}</h3>
          {usuario ? (
            <div className="user-menu">
              <button className="user-chip" type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
                <span className="avatar">{iniciales(nombreCompleto)}</span>
                <span className="user-copy">
                  <strong>{nombreCompleto}</strong>
                  <small>{etiquetaRol(usuario.rol)}</small>
                </span>
                <span className="chev">⌄</span>
              </button>
              {menu && (
                <div className="menu-flotante">
                  <Link to="/perfil" onClick={() => setMenu(false)}>Mi perfil</Link>
                  <button type="button" onClick={salir}>Cerrar sesión</button>
                </div>
              )}
            </div>
          ) : cargando ? null : (
            <div className="acciones-visitante">
              <Link to="/login" className="btn-sec btn-chico">Iniciar sesión</Link>
              <Link to="/registro" className="btn-primario btn-chico">Registrarse</Link>
            </div>
          )}
        </header>

        <section className="content">
          <Outlet />
        </section>
      </section>
    </main>
  )
}
