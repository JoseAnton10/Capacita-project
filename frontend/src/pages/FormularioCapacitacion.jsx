import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, subirArchivo } from '../api.js'
import MapaUbicacion from '../components/MapaUbicacion.jsx'
import Portada from '../components/Portada.jsx'
import { NIVELES, aInputFecha } from '../lib/formato.js'

const SUGERENCIAS_CATEGORIA = ['Tecnología', 'Gestión', 'Seguridad', 'Diseño']
const SUGERENCIAS_CIUDAD = ['Cusco', 'Lima', 'Arequipa', 'Trujillo', 'Chiclayo', 'Piura', 'Puno']
const TIPOS_PORTADA = ['image/jpeg', 'image/png']
const MAX_PORTADA = 2 * 1024 * 1024
const VACIO = {
  nombre: '', resumen: '', descripcion: '', temario: '', requisitos: '', incluye: '',
  categoria: '', tema: '', nivel: '', direccion: '', ciudad: '',
  latitud: null, longitud: null, capacidadMaxima: '', precio: '',
  sesiones: [{ inicio: '', fin: '', titulo: '' }],
  invitados: [], preguntas: [],
}
const MAX_INVITADOS = 6
const MAX_PREGUNTAS = 10

// Una fila está "vacía" si ninguno de sus campos tiene texto: se descarta al guardar.
const vacia = (fila) => Object.values(fila).every((v) => !String(v ?? '').trim())

// Crear y editar una capacitación (RF-19, RF-21): datos, ubicación en el mapa, capacidad, precio y horarios.
export default function FormularioCapacitacion() {
  const { id } = useParams()
  const editando = Boolean(id)
  const navegar = useNavigate()
  const [f, setF] = useState(VACIO)
  const [cargando, setCargando] = useState(editando)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const aviso = useLocation().state?.aviso ?? ''
  // Portada: la que ya tiene guardada, el archivo nuevo elegido (con su vista previa) o quitarla.
  const [portadaActual, setPortadaActual] = useState(null)
  const [archivo, setArchivo] = useState(null)
  const [vista, setVista] = useState(null)
  const [quitarPortada, setQuitarPortada] = useState(false)
  const [errorPortada, setErrorPortada] = useState('')
  const [arrastrando, setArrastrando] = useState(false)
  const inputArchivo = useRef(null)

  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista) }, [vista])

  function elegirArchivo(file) {
    setErrorPortada('')
    if (!file) return
    if (!TIPOS_PORTADA.includes(file.type)) return setErrorPortada('La imagen debe ser JPG o PNG.')
    if (file.size > MAX_PORTADA) return setErrorPortada('La imagen supera el máximo de 2 MB.')
    setArchivo(file)
    setVista(URL.createObjectURL(file))
    setQuitarPortada(false)
  }

  function quitarImagen() {
    setErrorPortada('')
    setArchivo(null)
    setVista(null)
    if (inputArchivo.current) inputArchivo.current.value = ''
    if (portadaActual) setQuitarPortada(true)
  }

  useEffect(() => {
    if (!editando) return
    api(`/mis-capacitaciones/${id}`)
      .then(({ capacitacion: c }) => { setPortadaActual(c.portadaUrl); return c })
      .then((c) => setF({
        nombre: c.nombre, resumen: c.resumen ?? '', descripcion: c.descripcion, temario: c.temario ?? '',
        requisitos: c.requisitos ?? '', incluye: c.incluye ?? '', categoria: c.categoria ?? '',
        tema: c.tema ?? '', nivel: c.nivel, direccion: c.direccion, ciudad: c.ciudad ?? '', latitud: c.latitud, longitud: c.longitud,
        capacidadMaxima: String(c.capacidadMaxima), precio: String(c.precio),
        sesiones: c.sesiones.length
          ? c.sesiones.map((s) => ({ id: s.id, inicio: aInputFecha(s.inicio), fin: aInputFecha(s.fin), titulo: s.titulo ?? '' }))
          : [{ inicio: '', fin: '', titulo: '' }],
        invitados: (c.invitados ?? []).map((i) => ({ nombre: i.nombre, cargo: i.cargo ?? '', descripcion: i.descripcion ?? '' })),
        preguntas: (c.preguntasFrecuentes ?? []).map((p) => ({ pregunta: p.pregunta, respuesta: p.respuesta })),
      }))
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false))
  }, [editando, id])

  const cambiar = (campo) => (e) => setF((x) => ({ ...x, [campo]: e.target.value }))
  const cambiarSesion = (i, campo, valor) =>
    setF((x) => ({ ...x, sesiones: x.sesiones.map((s, k) => (k === i ? { ...s, [campo]: valor } : s)) }))
  // Listas de filas editables (docentes invitados y preguntas frecuentes).
  const cambiarFila = (lista, i, campo, valor) =>
    setF((x) => ({ ...x, [lista]: x[lista].map((fila, k) => (k === i ? { ...fila, [campo]: valor } : fila)) }))
  const quitarFila = (lista, i) => setF((x) => ({ ...x, [lista]: x[lista].filter((_, k) => k !== i) }))
  const agregarFila = (lista, nueva) => setF((x) => ({ ...x, [lista]: [...x[lista], nueva] }))

  async function guardar(e) {
    e.preventDefault()
    setError('')
    if (!f.nivel) return setError('Selecciona un nivel.')
    if (f.capacidadMaxima === '' || f.precio === '') return setError('Indica la capacidad y el precio.')

    const sesiones = f.sesiones.filter((s) => s.inicio || s.fin)
    if (sesiones.some((s) => !s.inicio || !s.fin)) return setError('Completa el inicio y el fin de cada horario.')

    const invitados = f.invitados.filter((i) => !vacia(i))
    if (invitados.some((i) => !i.nombre.trim())) return setError('Cada docente invitado necesita un nombre.')
    const preguntas = f.preguntas.filter((p) => !vacia(p))
    if (preguntas.some((p) => !p.pregunta.trim() || !p.respuesta.trim())) return setError('Completa la pregunta y la respuesta de cada pregunta frecuente.')

    const cuerpo = {
      nombre: f.nombre, resumen: f.resumen, descripcion: f.descripcion, temario: f.temario,
      requisitos: f.requisitos, incluye: f.incluye, categoria: f.categoria, tema: f.tema,
      nivel: f.nivel, direccion: f.direccion, ciudad: f.ciudad, latitud: f.latitud, longitud: f.longitud,
      capacidadMaxima: Number(f.capacidadMaxima), precio: Number(f.precio),
      // El id de un horario existente se envía para conservarlo (y con él su asistencia registrada).
      sesiones: sesiones.map((s) => ({ ...(s.id && { id: s.id }), inicio: new Date(s.inicio).toISOString(), fin: new Date(s.fin).toISOString(), titulo: s.titulo })),
      invitados,
      preguntasFrecuentes: preguntas,
    }
    setGuardando(true)
    try {
      const { capacitacion } = await api(editando ? `/mis-capacitaciones/${id}` : '/mis-capacitaciones', { method: editando ? 'PUT' : 'POST', body: cuerpo })
      // La imagen se envía una vez guardada la capacitación (ya tiene id). Si falla, los datos ya están
      // guardados: se pasa a la edición para reintentar sin crear un duplicado.
      try {
        if (archivo) await subirArchivo(`/mis-capacitaciones/${capacitacion.id}/portada`, archivo)
        else if (quitarPortada) await api(`/mis-capacitaciones/${capacitacion.id}/portada`, { method: 'DELETE' })
      } catch (errImagen) {
        navegar(`/mis-capacitaciones/${capacitacion.id}/editar`, {
          replace: true,
          state: { aviso: `La capacitación se guardó, pero la imagen no se pudo subir: ${errImagen.message}` },
        })
        return
      }
      navegar('/mis-capacitaciones')
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  if (cargando) return <p className="nota">Cargando…</p>

  return (
    <>
      <Link to="/mis-capacitaciones" className="enlace-volver">← Volver a mis capacitaciones</Link>
      <div className="page-head">
        <div>
          <h1>{editando ? 'Editar capacitación' : 'Nueva capacitación'}</h1>
          <p>{editando ? 'Actualiza la información de tu capacitación.' : 'Se guardará como borrador hasta que la publiques.'}</p>
        </div>
      </div>

      {aviso && <p className="helper helper-error" role="alert"><span className="alert">!</span> {aviso}</p>}

      <form className="panel formulario-grande" onSubmit={guardar}>
        <label className="field">
          <span>Nombre</span>
          <span className="control plain"><input value={f.nombre} onChange={cambiar('nombre')} placeholder="Ej. Gestión de Proyectos Ágiles" required /></span>
        </label>

        <label className="field">
          <span>Resumen <small>(opcional) · aparece en la tarjeta del catálogo · {f.resumen.length}/140</small></span>
          <span className="control plain"><input value={f.resumen} onChange={cambiar('resumen')} maxLength={140} placeholder="Una frase que invite a conocer tu capacitación" /></span>
        </label>

        <label className="field">
          <span>Descripción</span>
          <textarea value={f.descripcion} onChange={cambiar('descripcion')} rows={3} placeholder="¿De qué trata y qué aprenderán?" required />
        </label>

        <label className="field">
          <span>Temario <small>(opcional, un tema por línea)</small></span>
          <textarea value={f.temario} onChange={cambiar('temario')} rows={4} />
        </label>

        <div className="dos-cols">
          <label className="field">
            <span>Qué incluye <small>(opcional, uno por línea)</small></span>
            <textarea value={f.incluye} onChange={cambiar('incluye')} rows={4} placeholder={'Material digital\nCertificado verificable'} />
          </label>
          <label className="field">
            <span>Requisitos previos <small>(opcional, uno por línea)</small></span>
            <textarea value={f.requisitos} onChange={cambiar('requisitos')} rows={4} placeholder={'Laptop propia\nNociones básicas de Excel'} />
          </label>
        </div>

        <div className="field">
          <span>Imagen de portada <small>(opcional)</small></span>
          <div className="portada-campo">
            <label
              className={`portada-zona ${arrastrando ? 'arrastrando' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }}
              onDragLeave={() => setArrastrando(false)}
              onDrop={(e) => { e.preventDefault(); setArrastrando(false); elegirArchivo(e.dataTransfer.files?.[0]) }}
            >
              <input ref={inputArchivo} type="file" accept="image/jpeg,image/png" onChange={(e) => elegirArchivo(e.target.files?.[0])} />
              <span className="portada-subir" aria-hidden="true">⇪</span>
              <strong>{archivo || (portadaActual && !quitarPortada) ? 'Cambiar imagen' : 'Subir imagen de portada'}</strong>
              <small>Arrastra una imagen o elige un archivo</small>
              <small>JPG o PNG, máximo 2 MB, proporción 16:9</small>
            </label>
            <div className="portada-vista">
              <Portada c={{ nombre: f.nombre || 'tu capacitación', categoria: f.categoria, portadaUrl: vista ?? (quitarPortada ? null : portadaActual) }} />
              <p className="nota">Vista previa de la tarjeta. Sin imagen se usa el color e ícono de la categoría.</p>
              {(archivo || (portadaActual && !quitarPortada)) && (
                <div className="portada-acciones">
                  <button type="button" className="btn-sec btn-chico" onClick={quitarImagen}>Quitar imagen</button>
                </div>
              )}
            </div>
          </div>
          {errorPortada && <p className="helper helper-error" role="alert"><span className="alert">!</span> {errorPortada}</p>}
        </div>

        <div className="tres-cols">
          <label className="field">
            <span>Categoría</span>
            <span className="control plain"><input list="categorias" value={f.categoria} onChange={cambiar('categoria')} placeholder="Tecnología" required /></span>
            <datalist id="categorias">{SUGERENCIAS_CATEGORIA.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          <label className="field">
            <span>Tema <small>(opcional)</small></span>
            <span className="control plain"><input value={f.tema} onChange={cambiar('tema')} placeholder="Programación" /></span>
          </label>
          <label className="field">
            <span>Nivel</span>
            <span className="control plain">
              <select value={f.nivel} onChange={cambiar('nivel')} required>
                <option value="">Selecciona</option>
                {Object.entries(NIVELES).map(([v, e]) => <option key={v} value={v}>{e}</option>)}
              </select>
            </span>
          </label>
        </div>

        <div className="dos-cols">
          <label className="field">
            <span>Capacidad máxima</span>
            <span className="control plain"><input type="number" min="1" step="1" value={f.capacidadMaxima} onChange={cambiar('capacidadMaxima')} required /></span>
          </label>
          <label className="field">
            <span>Precio (S/) <small>0 = gratuita</small></span>
            <span className="control plain"><input type="number" min="0" step="0.01" value={f.precio} onChange={cambiar('precio')} required /></span>
          </label>
        </div>

        <fieldset className="role-fieldset">
          <legend>Fechas y horarios</legend>
          {f.sesiones.map((s, i) => (
            <div className="sesion-bloque" key={i}>
              <div className="sesion-fila">
                <label className="field">
                  <span>Inicio</span>
                  <span className="control plain"><input type="datetime-local" value={s.inicio} onChange={(e) => cambiarSesion(i, 'inicio', e.target.value)} /></span>
                </label>
                <label className="field">
                  <span>Fin</span>
                  <span className="control plain"><input type="datetime-local" value={s.fin} onChange={(e) => cambiarSesion(i, 'fin', e.target.value)} /></span>
                </label>
                <button type="button" className="btn-sec btn-chico" onClick={() => setF((x) => ({ ...x, sesiones: x.sesiones.filter((_, k) => k !== i) }))} aria-label="Quitar horario">✕</button>
              </div>
              <label className="field">
                <span>Tema de esta sesión <small>(opcional)</small></span>
                <span className="control plain"><input value={s.titulo ?? ''} maxLength={120} onChange={(e) => cambiarSesion(i, 'titulo', e.target.value)} placeholder="Ej. Limpieza de datos con pandas" /></span>
              </label>
            </div>
          ))}
          <button type="button" className="btn-sec btn-chico alinear-izq" onClick={() => setF((x) => ({ ...x, sesiones: [...x.sesiones, { inicio: '', fin: '', titulo: '' }] }))}>
            + Agregar horario
          </button>
        </fieldset>

        <fieldset className="role-fieldset">
          <legend>Docentes invitados <small>(opcional, hasta {MAX_INVITADOS})</small></legend>
          {f.invitados.map((inv, i) => (
            <div className="fila-editable" key={i}>
              <div className="dos-cols">
                <label className="field">
                  <span>Nombre</span>
                  <span className="control plain"><input value={inv.nombre} maxLength={80} onChange={(e) => cambiarFila('invitados', i, 'nombre', e.target.value)} placeholder="Nombre y apellido" /></span>
                </label>
                <label className="field">
                  <span>Cargo o especialidad <small>(opcional)</small></span>
                  <span className="control plain"><input value={inv.cargo} maxLength={80} onChange={(e) => cambiarFila('invitados', i, 'cargo', e.target.value)} placeholder="Ej. Analista de datos senior" /></span>
                </label>
              </div>
              <label className="field">
                <span>Presentación breve <small>(opcional)</small></span>
                <textarea value={inv.descripcion} maxLength={300} rows={2} onChange={(e) => cambiarFila('invitados', i, 'descripcion', e.target.value)} />
              </label>
              <button type="button" className="btn-sec btn-chico alinear-izq" onClick={() => quitarFila('invitados', i)}>Quitar docente</button>
            </div>
          ))}
          {f.invitados.length < MAX_INVITADOS && (
            <button type="button" className="btn-sec btn-chico alinear-izq" onClick={() => agregarFila('invitados', { nombre: '', cargo: '', descripcion: '' })}>
              + Agregar docente invitado
            </button>
          )}
        </fieldset>

        <fieldset className="role-fieldset">
          <legend>Preguntas frecuentes <small>(opcional, hasta {MAX_PREGUNTAS})</small></legend>
          {f.preguntas.map((p, i) => (
            <div className="fila-editable" key={i}>
              <label className="field">
                <span>Pregunta</span>
                <span className="control plain"><input value={p.pregunta} maxLength={150} onChange={(e) => cambiarFila('preguntas', i, 'pregunta', e.target.value)} placeholder="Ej. ¿Necesito llevar mi laptop?" /></span>
              </label>
              <label className="field">
                <span>Respuesta</span>
                <textarea value={p.respuesta} maxLength={600} rows={2} onChange={(e) => cambiarFila('preguntas', i, 'respuesta', e.target.value)} />
              </label>
              <button type="button" className="btn-sec btn-chico alinear-izq" onClick={() => quitarFila('preguntas', i)}>Quitar pregunta</button>
            </div>
          ))}
          {f.preguntas.length < MAX_PREGUNTAS && (
            <button type="button" className="btn-sec btn-chico alinear-izq" onClick={() => agregarFila('preguntas', { pregunta: '', respuesta: '' })}>
              + Agregar pregunta frecuente
            </button>
          )}
        </fieldset>

        <div className="dos-cols">
          <label className="field">
            <span>Dirección</span>
            <span className="control plain"><input value={f.direccion} onChange={cambiar('direccion')} placeholder="Calle y número, ciudad" required /></span>
          </label>
          <label className="field">
            <span>Ciudad <small>(para filtrar en el catálogo)</small></span>
            <span className="control plain"><input list="ciudades" value={f.ciudad} onChange={cambiar('ciudad')} placeholder="Cusco" /></span>
            <datalist id="ciudades">{SUGERENCIAS_CIUDAD.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
        </div>

        <div className="field">
          <span>Ubicación en el mapa <small>(opcional: haz clic para marcar el punto)</small></span>
          <MapaUbicacion
            editable
            latitud={f.latitud}
            longitud={f.longitud}
            onChange={(lat, lng) => setF((x) => ({ ...x, latitud: lat, longitud: lng }))}
          />
          {f.latitud != null && (
            <button type="button" className="btn-sec btn-chico alinear-izq" onClick={() => setF((x) => ({ ...x, latitud: null, longitud: null }))}>
              Quitar marcador
            </button>
          )}
        </div>

        {error && <p className="helper helper-error" role="alert"><span className="alert">!</span> {error}</p>}

        <div className="acciones-form">
          <Link to="/mis-capacitaciones" className="btn-sec">Cancelar</Link>
          <button className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Guardar borrador'}</button>
        </div>
      </form>
    </>
  )
}
