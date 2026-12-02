import { prisma } from '../db.js';
import { duracionHoras } from './capacitaciones.js';

// Consultas de supervisión del administrador (RF-25). Solo lectura.

const ROLES = ['PARTICIPANTE', 'CAPACITADOR', 'ADMINISTRADOR'];
const ESTADOS_CAP = ['BORRADOR', 'PUBLICADA', 'OCULTA'];
const ESTADOS_INSC = ['PENDIENTE', 'CONFIRMADA', 'CANCELADA'];

export const filtrosValidos = { ROLES, ESTADOS_CAP, ESTADOS_INSC };

const coincide = (texto, campos) => ({
  OR: campos.map((campo) => ({ [campo]: { contains: texto, mode: 'insensitive' } })),
});

// Fase de una capacitación según sus sesiones.
export function fase(sesiones, ahora = new Date()) {
  if (sesiones.length === 0) return 'SIN_FECHAS';
  if (new Date(sesiones[0].inicio) > ahora) return 'PROGRAMADA';
  return sesiones.every((s) => new Date(s.fin) <= ahora) ? 'TERMINADA' : 'EN_CURSO';
}

export async function listarUsuarios({ rol, q }) {
  const usuarios = await prisma.usuario.findMany({
    where: {
      ...(rol && { rol }),
      ...(q && coincide(q, ['nombres', 'apellidos', 'email'])),
    },
    orderBy: { creadoEn: 'desc' },
    // Nunca se selecciona passwordHash.
    select: {
      id: true, email: true, nombres: true, apellidos: true, rol: true, creadoEn: true,
      _count: { select: { capacitaciones: true, inscripciones: true } },
    },
  });
  return usuarios.map(({ _count, ...u }) => ({
    ...u,
    nombreCompleto: `${u.nombres} ${u.apellidos}`,
    capacitaciones: _count.capacitaciones,
    inscripciones: _count.inscripciones,
  }));
}

export async function listarCapacitaciones({ estado, q }) {
  const lista = await prisma.capacitacion.findMany({
    where: {
      ...(estado && { estado }),
      ...(q && {
        OR: [
          ...coincide(q, ['nombre', 'categoria']).OR,
          { organizador: coincide(q, ['nombres', 'apellidos']) },
        ],
      }),
    },
    orderBy: { creadoEn: 'desc' },
    include: {
      organizador: { select: { nombres: true, apellidos: true } },
      sesiones: { orderBy: { inicio: 'asc' } },
      inscripciones: { select: { estado: true, pago: { select: { estado: true, monto: true } }, valoracion: { select: { puntuacion: true } } } },
    },
  });

  return lista.map((c) => {
    const activas = c.inscripciones.filter((i) => i.estado !== 'CANCELADA');
    const puntuaciones = c.inscripciones.flatMap((i) => (i.valoracion ? [i.valoracion.puntuacion] : []));
    const sumaPagos = (estado) =>
      c.inscripciones.reduce((t, i) => (i.pago?.estado === estado ? t + Number(i.pago.monto) : t), 0);
    return {
      id: c.id,
      nombre: c.nombre,
      organizador: `${c.organizador.nombres} ${c.organizador.apellidos}`,
      categoria: c.categoria,
      nivel: c.nivel,
      estado: c.estado,
      fase: fase(c.sesiones),
      primeraSesion: c.sesiones[0]?.inicio ?? null,
      horas: duracionHoras(c.sesiones),
      precio: Number(c.precio),
      capacidadMaxima: c.capacidadMaxima,
      inscritos: activas.length,
      confirmados: c.inscripciones.filter((i) => i.estado === 'CONFIRMADA').length,
      ingresos: sumaPagos('COMPLETADO'),
      reembolsado: sumaPagos('REEMBOLSADO'),
      valoraciones: puntuaciones.length,
      valoracionPromedio: puntuaciones.length
        ? Math.round((puntuaciones.reduce((t, p) => t + p, 0) / puntuaciones.length) * 10) / 10
        : null,
    };
  });
}

// Operaciones = inscripciones con su pago. Filtros: estado de inscripción, texto, rango de fechas.
export async function listarOperaciones({ estado, q, desde, hasta, limite }) {
  const filas = await prisma.inscripcion.findMany({
    where: {
      ...(estado && { estado }),
      ...((desde || hasta) && { creadaEn: { ...(desde && { gte: desde }), ...(hasta && { lte: hasta }) } }),
      ...(q && {
        OR: [
          { usuario: coincide(q, ['nombres', 'apellidos', 'email']) },
          { capacitacion: coincide(q, ['nombre']) },
        ],
      }),
    },
    orderBy: { creadaEn: 'desc' },
    ...(limite && { take: limite }),
    include: {
      usuario: { select: { nombres: true, apellidos: true, email: true } },
      capacitacion: { select: { id: true, nombre: true } },
      pago: true,
    },
  });
  return filas.map((i) => ({
    id: i.id,
    creadaEn: i.creadaEn,
    participante: `${i.usuario.nombres} ${i.usuario.apellidos}`,
    email: i.usuario.email,
    capacitacionId: i.capacitacion.id,
    capacitacion: i.capacitacion.nombre,
    estado: i.estado,
    pago: i.pago && { estado: i.pago.estado, monto: Number(i.pago.monto), metodo: i.pago.metodo, referencia: i.pago.referencia },
  }));
}

export async function resumenGeneral() {
  const [porRol, porEstadoCap, porEstadoInsc, pagos, certificados, valoraciones, recientes, capacitaciones] = await Promise.all([
    prisma.usuario.groupBy({ by: ['rol'], _count: { _all: true } }),
    prisma.capacitacion.groupBy({ by: ['estado'], _count: { _all: true } }),
    prisma.inscripcion.groupBy({ by: ['estado'], _count: { _all: true } }),
    prisma.pago.groupBy({ by: ['estado'], _count: { _all: true }, _sum: { monto: true } }),
    prisma.certificado.count(),
    prisma.valoracion.aggregate({ _avg: { puntuacion: true }, _count: { _all: true } }),
    listarOperaciones({ limite: 8 }),
    prisma.capacitacion.findMany({ where: { estado: 'PUBLICADA' }, select: { sesiones: { orderBy: { inicio: 'asc' }, select: { inicio: true, fin: true } } } }),
  ]);

  const cuenta = (filas, clave, valor) => filas.find((f) => f[clave] === valor)?._count._all ?? 0;
  const suma = (estado) => Number(pagos.find((p) => p.estado === estado)?._sum.monto ?? 0);
  const fases = capacitaciones.map((c) => fase(c.sesiones));
  const promedio = valoraciones._avg.puntuacion;

  return {
    usuarios: {
      total: porRol.reduce((t, f) => t + f._count._all, 0),
      participantes: cuenta(porRol, 'rol', 'PARTICIPANTE'),
      capacitadores: cuenta(porRol, 'rol', 'CAPACITADOR'),
      administradores: cuenta(porRol, 'rol', 'ADMINISTRADOR'),
    },
    capacitaciones: {
      total: porEstadoCap.reduce((t, f) => t + f._count._all, 0),
      publicadas: cuenta(porEstadoCap, 'estado', 'PUBLICADA'),
      borradores: cuenta(porEstadoCap, 'estado', 'BORRADOR'),
      ocultas: cuenta(porEstadoCap, 'estado', 'OCULTA'),
      // Fases de las publicadas.
      programadas: fases.filter((f) => f === 'PROGRAMADA').length,
      enCurso: fases.filter((f) => f === 'EN_CURSO').length,
      terminadas: fases.filter((f) => f === 'TERMINADA').length,
    },
    inscripciones: {
      total: porEstadoInsc.reduce((t, f) => t + f._count._all, 0),
      confirmadas: cuenta(porEstadoInsc, 'estado', 'CONFIRMADA'),
      pendientes: cuenta(porEstadoInsc, 'estado', 'PENDIENTE'),
      canceladas: cuenta(porEstadoInsc, 'estado', 'CANCELADA'),
    },
    // Todos los importes son simulados (no hay pasarela real).
    finanzas: {
      ingresos: suma('COMPLETADO'),
      reembolsado: suma('REEMBOLSADO'),
      pagosCompletados: cuenta(pagos, 'estado', 'COMPLETADO'),
    },
    certificadosEmitidos: certificados,
    valoraciones: {
      total: valoraciones._count._all,
      promedio: promedio === null ? null : Math.round(promedio * 10) / 10,
    },
    recientes,
  };
}
