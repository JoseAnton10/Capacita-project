import { prisma } from '../db.js';

// Seguimiento de una capacitación para su capacitador (lista de inscritos, asistencia y métricas).
// Devuelve null si la capacitación no existe o no pertenece a ese capacitador.
//
// Asistencia: la ausencia de registro significa "sin registrar"; presente=false significa "ausente".
// El porcentaje de asistencia se calcula sobre las sesiones que ya iniciaron.
export async function construirSeguimiento(capacitacionId, organizadorId, ahora = new Date()) {
  const c = await prisma.capacitacion.findFirst({
    where: { id: capacitacionId, organizadorId: Number(organizadorId) },
    include: {
      sesiones: { orderBy: { inicio: 'asc' } },
      inscripciones: {
        orderBy: { creadaEn: 'asc' },
        include: {
          usuario: { select: { nombres: true, apellidos: true, email: true } },
          pago: true,
          asistencias: true,
          certificado: true,
          valoracion: true,
        },
      },
    },
  });
  if (!c) return null;

  const realizadas = c.sesiones.filter((s) => new Date(s.inicio) <= ahora);
  const idsRealizadas = new Set(realizadas.map((s) => s.id));

  const inscritos = c.inscripciones.map((i) => {
    const asistencias = Object.fromEntries(i.asistencias.map((a) => [a.sesionId, a.presente]));
    const presentes = i.asistencias.filter((a) => a.presente && idsRealizadas.has(a.sesionId)).length;
    const confirmada = i.estado === 'CONFIRMADA';
    return {
      inscripcionId: i.id,
      participante: { ...i.usuario, nombreCompleto: `${i.usuario.nombres} ${i.usuario.apellidos}` },
      estado: i.estado,
      creadaEn: i.creadaEn,
      pago: i.pago && { estado: i.pago.estado, metodo: i.pago.metodo, referencia: i.pago.referencia, monto: Number(i.pago.monto) },
      asistencias,
      presentes,
      porcentajeAsistencia: confirmada && realizadas.length > 0 ? Math.round((presentes / realizadas.length) * 100) : null,
      certificado: i.certificado?.codigoVerificacion ?? null,
      valoracion: i.valoracion?.puntuacion ?? null,
    };
  });

  const valoradas = c.inscripciones.filter((i) => i.valoracion);
  const resenas = valoradas
    .map((i) => ({
      puntuacion: i.valoracion.puntuacion,
      comentario: i.valoracion.comentario,
      creadaEn: i.valoracion.creadaEn,
      participante: `${i.usuario.nombres} ${i.usuario.apellidos}`,
    }))
    .sort((a, b) => b.creadaEn - a.creadaEn);

  const activos = inscritos.filter((i) => i.estado !== 'CANCELADA');
  const confirmados = inscritos.filter((i) => i.estado === 'CONFIRMADA');
  const sumaPagos = (estado) =>
    c.inscripciones.reduce((t, i) => (i.pago?.estado === estado ? t + Number(i.pago.monto) : t), 0);

  const presentesTotales = confirmados.reduce((t, i) => t + i.presentes, 0);
  const posibles = confirmados.length * realizadas.length;

  const sesiones = c.sesiones.map((s) => {
    const registros = c.inscripciones.flatMap((i) => i.asistencias.filter((a) => a.sesionId === s.id));
    return {
      id: s.id,
      inicio: s.inicio,
      fin: s.fin,
      realizada: new Date(s.inicio) <= ahora,
      registrados: registros.length,
      presentes: registros.filter((a) => a.presente).length,
    };
  });

  return {
    capacitacion: {
      id: c.id,
      nombre: c.nombre,
      estado: c.estado,
      capacidadMaxima: c.capacidadMaxima,
      precio: Number(c.precio),
    },
    sesiones,
    inscritos,
    resenas,
    metricas: {
      certificadosEmitidos: c.inscripciones.filter((i) => i.certificado).length,
      valoracionesTotal: valoradas.length,
      valoracionPromedio: valoradas.length
        ? Math.round((valoradas.reduce((t, i) => t + i.valoracion.puntuacion, 0) / valoradas.length) * 10) / 10
        : null,
      inscritos: activos.length,
      confirmados: confirmados.length,
      pendientes: inscritos.filter((i) => i.estado === 'PENDIENTE').length,
      cancelados: inscritos.filter((i) => i.estado === 'CANCELADA').length,
      cuposDisponibles: Math.max(c.capacidadMaxima - activos.length, 0),
      ocupacion: Math.round((activos.length / c.capacidadMaxima) * 100),
      ingresos: sumaPagos('COMPLETADO'),
      reembolsado: sumaPagos('REEMBOLSADO'),
      sesionesTotal: c.sesiones.length,
      sesionesRealizadas: realizadas.length,
      asistenciaPromedio: posibles > 0 ? Math.round((presentesTotales / posibles) * 100) : null,
    },
  };
}
