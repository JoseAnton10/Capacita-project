import { urlFoto } from './fotosPerfil.js';
import { urlPortada } from './portadas.js';

// Datos del organizador que hacen falta para mostrar su nombre, tipo y foto.
export const seleccionOrganizador = {
  nombres: true, apellidos: true, tipoOrganizador: true, nombreOrganizacion: true, foto: true,
};

// Nombre público del organizador: el de la institución si lo es; si no, el de la persona.
export function nombreOrganizador(u) {
  return u.tipoOrganizador === 'INSTITUCION' && u.nombreOrganizacion
    ? u.nombreOrganizacion
    : `${u.nombres} ${u.apellidos}`;
}

// Cupos ocupados = inscripciones no canceladas.
export const incluirCapacitacion = {
  sesiones: { orderBy: { inicio: 'asc' } },
  organizador: { select: seleccionOrganizador },
  _count: { select: { inscripciones: { where: { estado: { not: 'CANCELADA' } } } } },
};

// Duración total en horas a partir de las sesiones (redondeada a 1 decimal).
export function duracionHoras(sesiones) {
  const ms = sesiones.reduce((t, s) => t + (new Date(s.fin) - new Date(s.inicio)), 0);
  return Math.round((ms / 3_600_000) * 10) / 10;
}

export function formatearCapacitacion(c) {
  const { _count, organizador, precio, portada, ...resto } = c;
  return {
    ...resto,
    portadaUrl: urlPortada(portada),
    precio: Number(precio),
    organizador: nombreOrganizador(organizador),
    organizadorTipo: organizador.tipoOrganizador,
    organizadorFotoUrl: urlFoto(organizador.foto),
    inscritos: _count.inscripciones,
    cuposDisponibles: Math.max(c.capacidadMaxima - _count.inscripciones, 0),
    duracionHoras: duracionHoras(c.sesiones),
  };
}

// Una capacitación "ya inició" cuando su primera sesión comenzó.
export function yaInicio(sesiones) {
  return sesiones.length > 0 && new Date(sesiones[0].inicio) <= new Date();
}

// Terminó cuando todas sus sesiones finalizaron.
export function yaTermino(sesiones, ahora = new Date()) {
  return sesiones.length > 0 && sesiones.every((s) => new Date(s.fin) <= ahora);
}
