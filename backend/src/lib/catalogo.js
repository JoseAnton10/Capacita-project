// Filtros, orden y paginación del catálogo público (RF-06, RF-07).

export const ORDENES = ['proximas', 'recientes', 'precio_asc', 'precio_desc', 'valoradas'];
export const LIMITE_DEFECTO = 12;
export const LIMITE_MAXIMO = 48;
const NIVELES = ['BASICO', 'INTERMEDIO', 'AVANZADO'];

// Acepta una fecha ISO completa o solo "AAAA-MM-DD". Con "hasta" y solo fecha, incluye todo ese día.
function leerFecha(valor, finDeDia = false) {
  if (!valor) return null;
  const texto = String(valor);
  const soloDia = /^\d{4}-\d{2}-\d{2}$/.test(texto);
  const fecha = new Date(soloDia ? `${texto}T${finDeDia ? '23:59:59.999' : '00:00:00.000'}Z` : texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function leerEntero(valor, defecto, minimo, maximo) {
  const n = Number.parseInt(String(valor ?? ''), 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, minimo), maximo) : defecto;
}

// Convierte los parámetros de la URL en la condición de búsqueda y la configuración de página.
// Un valor inválido no produce error: se ignora (o se usa el valor por defecto).
export function leerParametros(query) {
  const q = String(query.q ?? '').trim();
  const categoria = String(query.categoria ?? '').trim();
  const tema = String(query.tema ?? '').trim();
  const ciudad = String(query.ciudad ?? '').trim();
  const nivel = String(query.nivel ?? '').trim();
  const precioMax = query.precioMax === undefined ? NaN : Number(query.precioMax);
  const desde = leerFecha(query.desde);
  const hasta = leerFecha(query.hasta, true);
  const orden = ORDENES.includes(String(query.orden)) ? String(query.orden) : 'proximas';

  // Con fechas, interesa que alguna sesión caiga dentro del rango.
  const rangoSesion = desde || hasta
    ? { sesiones: { some: { inicio: { ...(desde && { gte: desde }), ...(hasta && { lte: hasta }) } } } }
    : {};

  const where = {
    estado: 'PUBLICADA',
    ...(categoria && { categoria }),
    ...(tema && { tema }),
    ...(ciudad && { ciudad: { equals: ciudad, mode: 'insensitive' } }),
    ...(NIVELES.includes(nivel) && { nivel }),
    ...(Number.isFinite(precioMax) && { precio: { lte: precioMax } }),
    ...rangoSesion,
    ...(q && {
      OR: [
        { nombre: { contains: q, mode: 'insensitive' } },
        { descripcion: { contains: q, mode: 'insensitive' } },
        { categoria: { contains: q, mode: 'insensitive' } },
        { tema: { contains: q, mode: 'insensitive' } },
        { ciudad: { contains: q, mode: 'insensitive' } },
        { direccion: { contains: q, mode: 'insensitive' } },
        { resumen: { contains: q, mode: 'insensitive' } },
        { organizador: { OR: [
          { nombres: { contains: q, mode: 'insensitive' } },
          { apellidos: { contains: q, mode: 'insensitive' } },
          { nombreOrganizacion: { contains: q, mode: 'insensitive' } },
        ] } },
      ],
    }),
  };

  return {
    where,
    orden,
    pagina: leerEntero(query.pagina, 1, 1, 100000),
    limite: leerEntero(query.limite, LIMITE_DEFECTO, 1, LIMITE_MAXIMO),
  };
}

// "Próximas primero": las que aún no empiezan (inscripciones abiertas), de la más cercana a la más lejana;
// después las que ya empezaron o terminaron, de la más reciente a la más antigua.
function porProximidad(a, b, ahora) {
  const ia = a.sesiones[0]?.inicio;
  const ib = b.sesiones[0]?.inicio;
  const abiertaA = ia != null && ia > ahora;
  const abiertaB = ib != null && ib > ahora;
  if (abiertaA && abiertaB) return ia - ib || a.id - b.id;
  if (abiertaA) return -1;
  if (abiertaB) return 1;
  return (ib?.getTime() ?? -Infinity) - (ia?.getTime() ?? -Infinity) || b.id - a.id;
}

// Ordena filas livianas { id, precio, creadoEn, sesiones:[{ inicio }] } (sesiones de menor a mayor).
// "resumen" es Map(id → { promedio, total }) y solo hace falta para el orden "valoradas".
// Se ordena en memoria sobre datos mínimos y luego se trae el detalle solo de la página pedida.
export function ordenar(filas, orden, resumen = new Map(), ahora = new Date()) {
  const proximas = (a, b) => porProximidad(a, b, ahora);
  const comparador = {
    proximas,
    recientes: (a, b) => b.creadoEn - a.creadoEn || b.id - a.id,
    precio_asc: (a, b) => Number(a.precio) - Number(b.precio) || proximas(a, b),
    precio_desc: (a, b) => Number(b.precio) - Number(a.precio) || proximas(a, b),
    valoradas: (a, b) => {
      const va = resumen.get(a.id);
      const vb = resumen.get(b.id);
      return (vb?.promedio ?? -1) - (va?.promedio ?? -1) || (vb?.total ?? 0) - (va?.total ?? 0) || proximas(a, b);
    },
  }[orden];
  return [...filas].sort(comparador);
}
