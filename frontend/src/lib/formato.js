export const NIVELES = { BASICO: 'Básico', INTERMEDIO: 'Intermedio', AVANZADO: 'Avanzado' }

const dia = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short' })
const horaFmt = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false })
const diaLargo = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })

const fechaCortaFmt = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })
export const fechaCorta = (iso) => fechaCortaFmt.format(new Date(iso))

// Importe simple (a diferencia de soles(), no muestra "Gratis" para 0).
export const importe = (n) => `S/ ${Number(n).toFixed(2)}`

export const soles =(n) => (n === 0 ? 'Gratis' : `S/ ${Number(n).toFixed(2)}`)

// "lun, 23 nov · 18:00 – 21:00"
export function formatoSesion(s) {
  return `${dia.format(new Date(s.inicio))} · ${horaFmt.format(new Date(s.inicio))} – ${horaFmt.format(new Date(s.fin))}`
}

export function formatoSesionLarga(s) {
  const d = diaLargo.format(new Date(s.inicio))
  return `${d.charAt(0).toUpperCase()}${d.slice(1)}, ${horaFmt.format(new Date(s.inicio))} a ${horaFmt.format(new Date(s.fin))}`
}

// Una capacitación "ya inició" cuando su primera sesión comenzó (las inscripciones y cancelaciones se cierran).
export const yaInicio = (sesiones) => sesiones.length > 0 && new Date(sesiones[0].inicio) <= new Date()

export const horas =(h) => `${Number.isInteger(h) ? h : h.toFixed(1)} h`

export function iniciales(texto = '') {
  return texto.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
}

// Apariencia de la portada del curso según su categoría (colores e ícono del diseño).
export function visualCategoria(categoria) {
  switch (categoria) {
    case 'Tecnología': return { portada: 'cover-tech', icono: 'icon-code' }
    case 'Gestión': return { portada: 'cover-management', icono: 'icon-bars' }
    case 'Seguridad': return { portada: 'cover-security', icono: 'icon-shield' }
    case 'Diseño': return { portada: 'cover-design', icono: 'icon-layout' }
    default: return { portada: 'cover-tech', icono: 'icon-chart' }
  }
}

// Un texto de varias líneas (una por elemento) a una lista, sin líneas vacías.
export const lineas = (texto) => (texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean)

// ¿Queda alguna sesión por terminar? (para ofrecer "Agregar al calendario")
export function haySesionesPorVenir(sesiones) {
  const ahora = new Date()
  return sesiones.some((s) => new Date(s.fin) > ahora)
}

// <input type="datetime-local"> trabaja en hora local sin zona: conversión de ida y vuelta.
export function aInputFecha(iso) {
  const d = new Date(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
