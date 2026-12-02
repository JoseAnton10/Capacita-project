import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requiereAuth, requiereRol } from '../middleware/auth.js';
import { nombreOrganizador, seleccionOrganizador, yaInicio } from '../lib/capacitaciones.js';
import { progresoInscripcion } from '../lib/progreso.js';

// Inscripción, pago simulado y cancelación (RF-11 a RF-14).
// Los pagos son SIMULADOS: no hay pasarela real (decisión del informe).
const router = Router();
router.use(requiereAuth, requiereRol('PARTICIPANTE'));

const incluirInscripcion = {
  pago: true,
  asistencias: { select: { sesionId: true, presente: true } },
  certificado: { select: { codigoVerificacion: true, emitidoEn: true } },
  valoracion: { select: { puntuacion: true, comentario: true } },
  capacitacion: {
    select: {
      id: true, nombre: true, direccion: true, precio: true, estado: true, categoria: true,
      sesiones: { orderBy: { inicio: 'asc' } },
      organizadorId: true,
      organizador: { select: seleccionOrganizador },
    },
  },
};

function formatear(i) {
  const { capacitacion: c, pago, ...resto } = i;
  return {
    ...resto,
    progreso: progresoInscripcion(resto.estado, c.sesiones, resto.asistencias),
    pago: pago && { ...pago, monto: Number(pago.monto) },
    capacitacion: {
      ...c,
      precio: Number(c.precio),
      organizador: nombreOrganizador(c.organizador),
    },
  };
}

// Error de negocio con código HTTP, para abortar dentro de una transacción.
class ErrorNegocio extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

const manejar = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e instanceof ErrorNegocio) return res.status(e.estado).json({ error: e.message });
    throw e;
  }
};

router.get('/', async (req, res) => {
  const lista = await prisma.inscripcion.findMany({
    where: { usuarioId: Number(req.usuario.id) },
    include: incluirInscripcion,
    orderBy: { creadaEn: 'desc' },
  });
  res.json({ inscripciones: lista.map(formatear) });
});

// Solicitar inscripción. La validación de cupos ocurre dentro de una transacción con la fila
// de la capacitación bloqueada (FOR UPDATE): dos personas no pueden tomar el último cupo.
router.post('/', manejar(async (req, res) => {
  const datos = z.object({ capacitacionId: z.number().int() }).safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: 'Capacitación inválida.' });
  const { capacitacionId } = datos.data;
  const usuarioId = Number(req.usuario.id);

  const inscripcion = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM capacitaciones WHERE id = ${capacitacionId} FOR UPDATE`;

    const c = await tx.capacitacion.findUnique({
      where: { id: capacitacionId },
      include: { sesiones: { orderBy: { inicio: 'asc' } } },
    });
    if (!c || c.estado !== 'PUBLICADA') throw new ErrorNegocio(404, 'Capacitación no disponible.');
    if (c.organizadorId === usuarioId) throw new ErrorNegocio(403, 'No puedes inscribirte en tu propia capacitación.');
    if (yaInicio(c.sesiones)) throw new ErrorNegocio(409, 'Esta capacitación ya inició; las inscripciones están cerradas.');

    const ocupados = await tx.inscripcion.count({
      where: { capacitacionId, estado: { not: 'CANCELADA' } },
    });
    if (ocupados >= c.capacidadMaxima) throw new ErrorNegocio(409, 'No quedan cupos disponibles.');

    const previa = await tx.inscripcion.findUnique({
      where: { usuarioId_capacitacionId: { usuarioId, capacitacionId } },
    });
    if (previa && previa.estado !== 'CANCELADA') throw new ErrorNegocio(409, 'Ya estás inscrito en esta capacitación.');

    // Gratuita: queda confirmada. De pago: queda pendiente (retiene el cupo) hasta pagar.
    const estado = Number(c.precio) === 0 ? 'CONFIRMADA' : 'PENDIENTE';
    return previa
      ? tx.inscripcion.update({ where: { id: previa.id }, data: { estado, creadaEn: new Date() }, include: incluirInscripcion })
      : tx.inscripcion.create({ data: { usuarioId, capacitacionId, estado }, include: incluirInscripcion });
  });

  res.status(201).json({ inscripcion: formatear(inscripcion) });
}));

// Pago simulado: siempre se aprueba y deja un comprobante ficticio.
router.post('/:id/pago', manejar(async (req, res) => {
  const id = Number(req.params.id);
  const datos = z.object({ metodo: z.enum(['TARJETA', 'YAPE', 'TRANSFERENCIA'], { error: 'Elige un método de pago.' }) })
    .safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });

  const inscripcion = await prisma.$transaction(async (tx) => {
    const i = await tx.inscripcion.findFirst({
      where: { id, usuarioId: Number(req.usuario.id) },
      include: { capacitacion: true },
    });
    if (!i) throw new ErrorNegocio(404, 'Inscripción no encontrada.');
    if (i.estado !== 'PENDIENTE') throw new ErrorNegocio(409, 'Esta inscripción no tiene un pago pendiente.');

    const datosPago = {
      monto: i.capacitacion.precio,
      estado: 'COMPLETADO',
      metodo: datos.data.metodo,
      referencia: `SIM-${randomBytes(4).toString('hex').toUpperCase()}`,
    };
    await tx.pago.upsert({
      where: { inscripcionId: id },
      update: datosPago,
      create: { inscripcionId: id, ...datosPago },
    });
    return tx.inscripcion.update({ where: { id }, data: { estado: 'CONFIRMADA' }, include: incluirInscripcion });
  });

  res.json({ inscripcion: formatear(inscripcion) });
}));

// Cancelar. Si ya había pago completado, se marca como reembolsado (simulado).
router.post('/:id/cancelar', manejar(async (req, res) => {
  const id = Number(req.params.id);

  const inscripcion = await prisma.$transaction(async (tx) => {
    const i = await tx.inscripcion.findFirst({
      where: { id, usuarioId: Number(req.usuario.id) },
      include: { pago: true, capacitacion: { include: { sesiones: { orderBy: { inicio: 'asc' } } } } },
    });
    if (!i) throw new ErrorNegocio(404, 'Inscripción no encontrada.');
    if (i.estado === 'CANCELADA') throw new ErrorNegocio(409, 'La inscripción ya está cancelada.');
    if (yaInicio(i.capacitacion.sesiones)) throw new ErrorNegocio(409, 'La capacitación ya inició; no se puede cancelar.');

    if (i.pago?.estado === 'COMPLETADO') {
      await tx.pago.update({ where: { id: i.pago.id }, data: { estado: 'REEMBOLSADO' } });
    }
    return tx.inscripcion.update({ where: { id }, data: { estado: 'CANCELADA' }, include: incluirInscripcion });
  });

  res.json({ inscripcion: formatear(inscripcion) });
}));

// Obtener el certificado (RF-15, RF-16): requiere capacitación terminada y asistencia mínima.
// Es idempotente: si ya se emitió, devuelve el mismo certificado.
router.post('/:id/certificado', manejar(async (req, res) => {
  const id = Number(req.params.id);
  const i = await prisma.inscripcion.findFirst({
    where: { id, usuarioId: Number(req.usuario.id) },
    include: incluirInscripcion,
  });
  if (!i) throw new ErrorNegocio(404, 'Inscripción no encontrada.');
  if (i.certificado) return res.json({ inscripcion: formatear(i) });

  const p = progresoInscripcion(i.estado, i.capacitacion.sesiones, i.asistencias);
  if (i.estado !== 'CONFIRMADA') throw new ErrorNegocio(409, 'Solo las inscripciones confirmadas obtienen certificado.');
  if (!p.terminada) throw new ErrorNegocio(409, 'La capacitación aún no termina.');
  if (!p.certificable) {
    throw new ErrorNegocio(409, `Necesitas al menos ${p.minimoCertificado} % de asistencia para el certificado (tienes ${p.porcentajeAsistencia} %).`);
  }

  // El código es aleatorio y no adivinable: es lo que permite la verificación pública.
  const codigo = `CAP-${randomBytes(5).toString('hex').toUpperCase()}`;
  await prisma.certificado.create({ data: { inscripcionId: id, codigoVerificacion: codigo } });
  const actualizada = await prisma.inscripcion.findUnique({ where: { id }, include: incluirInscripcion });
  res.status(201).json({ inscripcion: formatear(actualizada) });
}));

const valoracionSchema = z.object({
  puntuacion: z.number({ error: 'Elige una puntuación de 1 a 5.' }).int('Elige una puntuación de 1 a 5.')
    .min(1, 'Elige una puntuación de 1 a 5.').max(5, 'Elige una puntuación de 1 a 5.'),
  comentario: z.string().trim().max(500, 'El comentario no puede superar los 500 caracteres.').nullish().transform((v) => v || null),
});

// Valorar la capacitación (RF-18): una valoración por inscripción, editable. Solo cuando terminó.
router.put('/:id/valoracion', manejar(async (req, res) => {
  const id = Number(req.params.id);
  const datos = valoracionSchema.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });

  const i = await prisma.inscripcion.findFirst({
    where: { id, usuarioId: Number(req.usuario.id) },
    include: incluirInscripcion,
  });
  if (!i) throw new ErrorNegocio(404, 'Inscripción no encontrada.');
  if (!progresoInscripcion(i.estado, i.capacitacion.sesiones, i.asistencias).puedeValorar) {
    throw new ErrorNegocio(409, 'Podrás valorar la capacitación cuando termine.');
  }

  await prisma.valoracion.upsert({
    where: { inscripcionId: id },
    update: datos.data,
    create: { inscripcionId: id, ...datos.data },
  });
  const actualizada = await prisma.inscripcion.findUnique({ where: { id }, include: incluirInscripcion });
  res.json({ inscripcion: formatear(actualizada) });
}));

export default router;
