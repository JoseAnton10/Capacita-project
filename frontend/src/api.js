const CLAVE_TOKEN = 'capacita_token'

export const guardarToken = (t) => localStorage.setItem(CLAVE_TOKEN, t)
export const leerToken = () => localStorage.getItem(CLAVE_TOKEN)
export const borrarToken = () => localStorage.removeItem(CLAVE_TOKEN)

// Descarga un archivo que la API solo entrega con sesión (por ejemplo, un reporte CSV).
export async function descargar(ruta, nombreArchivo) {
  const token = leerToken()
  const res = await fetch(`/api${ruta}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const datos = await res.json().catch(() => ({}))
    throw new Error(datos.error ?? 'No se pudo descargar el archivo.')
  }
  const url = URL.createObjectURL(await res.blob())
  const enlace = Object.assign(document.createElement('a'), { href: url, download: nombreArchivo })
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  URL.revokeObjectURL(url)
}

// Envía un archivo como cuerpo de la petición (por ejemplo, la portada de una capacitación).
export async function subirArchivo(ruta, archivo) {
  const token = leerToken()
  const res = await fetch(`/api${ruta}`, {
    method: 'PUT',
    headers: { 'Content-Type': archivo.type, ...(token && { Authorization: `Bearer ${token}` }) },
    body: archivo,
  })
  const datos = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(datos.error ?? 'No se pudo subir el archivo.')
  return datos
}

// Cliente mínimo para la API. Lanza Error con el mensaje que envía el servidor.
export async function api(ruta, { method = 'GET', body } = {}) {
  const token = leerToken()
  const res = await fetch(`/api${ruta}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const datos = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(datos.error ?? 'Ocurrió un error. Inténtalo de nuevo.')
  return datos
}
