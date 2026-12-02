import { createContext, useContext, useEffect, useState } from 'react'
import { api, borrarToken, guardarToken, leerToken } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(Boolean(leerToken()))

  // Al abrir la app, si hay un token guardado, recupera la sesión.
  useEffect(() => {
    if (!leerToken()) return
    api('/auth/yo')
      .then((d) => setUsuario(d.usuario))
      .catch(() => borrarToken())
      .finally(() => setCargando(false))
  }, [])

  const iniciarSesion = async (email, password, rol) => {
    const { token, usuario } = await api('/auth/login', { method: 'POST', body: { email, password, rol } })
    guardarToken(token)
    setUsuario(usuario)
  }

  // El registro no inicia sesión: el diseño lleva a "Registro exitoso" y luego al login.
  const registrarse = (datos) => api('/auth/registro', { method: 'POST', body: datos })

  const cerrarSesion = () => {
    borrarToken()
    setUsuario(null)
  }

  // Tras editar el perfil: refresca el nombre que se muestra en la barra superior.
  const actualizarUsuario = (nuevo) => setUsuario(nuevo)

  return (
    <AuthContext.Provider value={{ usuario, cargando, iniciarSesion, registrarse, cerrarSesion, actualizarUsuario }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
