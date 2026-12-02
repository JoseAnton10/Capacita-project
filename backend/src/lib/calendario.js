// Archivo de calendario (.ics, RFC 5545) con las sesiones de una capacitación, para agregarla al
// calendario del teléfono o del correo. Las horas van en UTC: cada calendario las muestra en la zona del usuario.

const CRLF = '\r\n';

const aUtc = (fecha) => fecha.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

// Escapa los caracteres con significado especial en un valor de texto.
const escapar = (texto) =>
  String(texto ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');

// Las líneas no pueden pasar de 75 octetos; las que sobran continúan en otra línea que empieza con un espacio.
function plegar(linea) {
  const partes = [];
  let actual = '';
  let bytes = 0;
  let limite = 75;
  for (const caracter of linea) {
    const tamano = Buffer.byteLength(caracter);
    if (bytes + tamano > limite) {
      partes.push(actual);
      actual = '';
      bytes = 0;
      limite = 74; // la línea de continuación ya gasta 1 octeto en su espacio inicial
    }
    actual += caracter;
    bytes += tamano;
  }
  partes.push(actual);
  return partes.join(CRLF + ' ');
}

// Solo incluye las sesiones que aún no terminaron. Devuelve null si no queda ninguna.
export function generarCalendario({ capacitacion, organizador, sesiones, url, ahora = new Date() }) {
  const porVenir = sesiones.filter((s) => new Date(s.fin) > ahora);
  if (porVenir.length === 0) return null;

  const lugar = capacitacion.ciudad && !capacitacion.direccion.includes(capacitacion.ciudad)
    ? `${capacitacion.direccion}, ${capacitacion.ciudad}`
    : capacitacion.direccion;

  const eventos = porVenir.flatMap((s) => {
    const numero = sesiones.findIndex((x) => x.id === s.id) + 1;
    const titulo = sesiones.length > 1
      ? `${capacitacion.nombre} (sesión ${numero} de ${sesiones.length})`
      : capacitacion.nombre;
    return [
      'BEGIN:VEVENT',
      `UID:capacita-${capacitacion.id}-sesion-${s.id}@capacita`,
      `DTSTAMP:${aUtc(ahora)}`,
      `DTSTART:${aUtc(new Date(s.inicio))}`,
      `DTEND:${aUtc(new Date(s.fin))}`,
      `SUMMARY:${escapar(titulo)}`,
      `LOCATION:${escapar(lugar)}`,
      `DESCRIPTION:${escapar(`${s.titulo ? `Tema: ${s.titulo}\n` : ''}Docente: ${organizador}\nMás información: ${url}`)}`,
      `URL:${url}`,
      ...(capacitacion.latitud != null && capacitacion.longitud != null
        ? [`GEO:${capacitacion.latitud};${capacitacion.longitud}`]
        : []),
      'END:VEVENT',
    ];
  });

  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Capacita//Capacitaciones//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(capacitacion.nombre)}`,
    ...eventos,
    'END:VCALENDAR',
  ];
  return lineas.map(plegar).join(CRLF) + CRLF;
}

// Nombre de archivo seguro (solo ASCII): "Gestión de Proyectos" → "capacita-gestion-de-proyectos.ics"
export function nombreArchivoCalendario(nombre) {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `capacita-${limpio || 'capacitacion'}.ics`;
}
