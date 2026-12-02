import { Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'
import Admin from './pages/Admin.jsx'
import RutaProtegida from './components/RutaProtegida.jsx'
import Catalogo from './pages/Catalogo.jsx'
import Detalle from './pages/Detalle.jsx'
import FormularioCapacitacion from './pages/FormularioCapacitacion.jsx'
import Guardados from './pages/Guardados.jsx'
import Login from './pages/Login.jsx'
import MisCapacitaciones from './pages/MisCapacitaciones.jsx'
import MisInscripciones from './pages/MisInscripciones.jsx'
import Organizador from './pages/Organizador.jsx'
import Perfil from './pages/Perfil.jsx'
import Recuperar from './pages/Recuperar.jsx'
import Registro from './pages/Registro.jsx'
import Restablecer from './pages/Restablecer.jsx'
import RegistroExitoso from './pages/RegistroExitoso.jsx'
import Seguimiento from './pages/Seguimiento.jsx'
import Verificar from './pages/Verificar.jsx'

export default function App() {
  return (
    <Routes>
      {/* Pantallas de acceso (sin barra lateral) */}
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />
      <Route path="/registro-exitoso" element={<RegistroExitoso />} />
      <Route path="/recuperar" element={<Recuperar />} />
      <Route path="/restablecer/:token" element={<Restablecer />} />

      {/* Aplicación (barra lateral + barra superior) */}
      <Route element={<AppShell />}>
        <Route path="/" element={<Catalogo />} />
        <Route path="/capacitaciones/:id" element={<Detalle />} />
        <Route path="/organizadores/:id" element={<Organizador />} />
        <Route path="/verificar/:codigo?" element={<Verificar />} />

        <Route element={<RutaProtegida roles={['PARTICIPANTE']} />}>
          <Route path="/mis-inscripciones" element={<MisInscripciones />} />
          <Route path="/guardados" element={<Guardados />} />
        </Route>

        <Route element={<RutaProtegida />}>
          <Route path="/perfil" element={<Perfil />} />
        </Route>

        <Route element={<RutaProtegida roles={['ADMINISTRADOR']} />}>
          <Route path="/admin" element={<Admin />} />
        </Route>

        <Route element={<RutaProtegida roles={['CAPACITADOR']} />}>
          <Route path="/mis-capacitaciones" element={<MisCapacitaciones />} />
          <Route path="/mis-capacitaciones/nueva" element={<FormularioCapacitacion />} />
          <Route path="/mis-capacitaciones/:id/editar" element={<FormularioCapacitacion />} />
          <Route path="/mis-capacitaciones/:id/seguimiento" element={<Seguimiento />} />
        </Route>

        <Route path="*" element={<p className="nota">Página no encontrada.</p>} />
      </Route>
    </Routes>
  )
}
