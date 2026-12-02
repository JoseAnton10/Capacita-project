// Filtro de fechas del catálogo. Las fechas se calculan en hora local del usuario y se envían como ISO.
export const OPCIONES_FECHA = [
  { valor: '', etiqueta: 'Cualquier fecha' },
  { valor: 'semana', etiqueta: 'Esta semana' },
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: 'proximo-mes', etiqueta: 'Próximo mes' },
  { valor: 'rango', etiqueta: 'Elegir fechas…' },
]

const inicioDelDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const finDelDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)

// "AAAA-MM-DD" (lo que entrega <input type="date">) a una fecha local; null si está vacío.
function leerDia(texto) {
  if (!texto) return null
  const [anio, mes, dia] = texto.split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}

// Devuelve { desde, hasta } en ISO (cualquiera puede faltar) según la opción elegida.
export function rangoDeFecha(opcion, desdeTexto = '', hastaTexto = '', ahora = new Date()) {
  const hoy = inicioDelDia(ahora)
  let desde = null
  let hasta = null
  switch (opcion) {
    case 'semana': { // hasta el domingo
      desde = hoy
      hasta = finDelDia(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + ((7 - hoy.getDay()) % 7)))
      break
    }
    case 'mes':
      desde = hoy
      hasta = finDelDia(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0))
      break
    case 'proximo-mes':
      desde = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1)
      hasta = finDelDia(new Date(hoy.getFullYear(), hoy.getMonth() + 2, 0))
      break
    case 'rango': {
      desde = leerDia(desdeTexto)
      const fin = leerDia(hastaTexto)
      hasta = fin && finDelDia(fin)
      break
    }
    default:
  }
  return { ...(desde && { desde: desde.toISOString() }), ...(hasta && { hasta: hasta.toISOString() }) }
}
