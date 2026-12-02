import express, { Router } from 'express';
import { z } from 'zod';
import { TAMANO_MAXIMO, borrarPortada, guardarPortada, tipoDeImagen } from '../lib/portadas.js';
import { prisma } from '../db.js';
import { requiereAuth, requiereRol } from '../middleware/auth.js';
import { formatearCapacitacion, incluirCapacitacion } from '../lib/capacitaciones.js';
import { construirSeguimiento } from '../lib/seguimiento.js';

// Gestión de capacitaciones del capacitador (RF-19, RF-20, RF-21).
// Cada capacitador solo ve y modifica las suyas.
const router = Router();
router.use(requiereAuth, requiereRol('CAPACITADOR'));

const textoOpcional = (max) =>
  z.string().trim().max(max).nullish().transform((v) => v || null);

// "id" identifica un horario ya existente (se conserva y se actualiza); sin id se crea uno nuevo.
const sesionSchema = z
  .object({ id: z.number().int().nullish(), inicio: z.coerce.date(), fin: z.coerce.date(), titulo: textoOpcional(120) })
  .refine((s) => s.fin > s.inicio, { message: 'La hora de fin debe ser posterior al inicio.' });

// Ficha enriquecida: docentes invitados y preguntas frecuentes (listas cortas, todo opcional).
const invitadoSchema = z.object({
  nombre: z.string().trim().min(2, 'Cada docente invitado necesita un nombre.').max(80),
  cargo: textoOpcional(80),
  descripcion: textoOpcional(300),
});
const preguntaSchema = z.object({
  pregunta: z.string().trim().min(3, 'Cada pregunta frecuente necesita su pregunta.').max(150),
  respuesta: z.string().trim().min(2, 'Cada pregunta frecuente necesita su respuesta.').max(600),
});

const capacitacionSchema = z
  .object({
    nombre: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres.').max(120),
    resumen: textoOpcional(140),
    requisitos: textoOpcional(1000),
    incluye: textoOpcional(1000),
    invitados: z.array(invitadoSchema).max(6, 'Puedes agregar hasta 6 docentes invitados.').default([]),
    preguntasFrecuentes: z.array(preguntaSchema).max(10, 'Puedes agregar hasta 10 preguntas frecuentes.').default([]),
    descripcion: z.string().trim().min(10, 'La descripción debe tener al menos 10 caracteres.').max(2000),
    temario: textoOpcional(4000),
    categoria: z.string().trim().min(1, 'Indica una categoría.').max(60),
    tema: textoOpcional(60),
    nivel: z.enum(['BASICO', 'INTERMEDIO', 'AVANZADO'], { error: 'Selecciona un nivel.' }),
    direccion: z.string().trim().min(5, 'Indica la dirección.').max(200),
    ciudad: textoOpcional(60),
    latitud: z.number().min(-90).max(90).nullish(),
    longitud: z.number().min(-180).max(180).nullish(),
    capacidadMaxima: z.number().int('La capacidad debe ser un número entero.').min(1, 'La capacidad mínima es 1.').max(10000),
    precio: z.number().min(0, 'El precio no puede ser negativo.').max(100000),
    sesiones: z.array(sesionSchema).max(60),
  })
  .refine((d) => (d.latitud == null) === (d.longitud == null), {
    message: 'La ubicación en el mapa requiere latitud y longitud.',
    path: ['latitud'],
  });

function parsearId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return null;
  }
  return id;
}

// Devuelve la capacitación solo si pertenece al capacitador autenticado.
const buscarPropia = (id, usuarioId) =>
  prisma.capacitacion.findFirst({
    where: { id, organizadorId: Number(usuarioId) },
    include: incluirCapacitacion,
  });

router.get('/', async (req, res) => {
  const lista = await prisma.capacitacion.findMany({
    where: { organizadorId: Number(req.usuario.id) },
    include: incluirCapacitacion,
    orderBy: { creadoEn: 'desc' },
  });
  res.json({ capacitaciones: lista.map(formatearCapacitacion) });
});

router.get('/:id', async (req, res) => {
  const id = parsearId(req, res);
  if (id === null) return;
  const c = await buscarPropia(id, req.usuario.id);
  if (!c) return res.status(404).json({ error: 'Capacitación no encontrada.' });
  res.json({ capacitacion: formatearCapacitacion(c) });
});

// Se crea como BORRADOR; se publica con POST /:id/estado.
router.post('/', async (req, res) => {
  const datos = capacitacionSchema.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });
  const { sesiones, ...resto } = datos.data;

  const creada = await prisma.capacitacion.create({
    data: { ...resto, organizadorId: Number(req.usuario.id), sesiones: { create: sesiones } },
    include: incluirCapacitacion,
  });
  res.status(201).json({ capacitacion: formatearCapacitacion(creada) });
});

router.put('/:id', async (req, res) => {
  const id = parsearId(req, res);
  if (id === null) return;
  const actual = await buscarPropia(id, req.usuario.id);
  if (!actual) return res.status(404).json({ error: 'Capacitación no encontrada.' });

  const datos = capacitacionSchema.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });
  const { sesiones, ...resto } = datos.data;

  // La capacidad no puede quedar por debajo de los cupos ya ocupados.
  if (resto.capacidadMaxima < actual._count.inscripciones) {
    return res.status(409).json({
      error: `Ya hay ${actual._count.inscripciones} inscritos; la capacidad no puede ser menor.`,
    });
  }

  // Los horarios con id se conservan (así no se pierde su asistencia); los demás se crean.
  // Quitar un horario que ya tiene asistencia registrada no está permitido.
  const existentes = await prisma.sesion.findMany({
    where: { capacitacionId: id },
    include: { _count: { select: { asistencias: true } } },
  });
  const idsExistentes = new Set(existentes.map((s) => s.id));
  const conservar = sesiones.filter((s) => s.id != null);
  if (conservar.some((s) => !idsExistentes.has(s.id))) {
    return res.status(400).json({ error: 'Alguno de los horarios no pertenece a esta capacitación.' });
  }
  const idsConservados = new Set(conservar.map((s) => s.id));
  const aQuitar = existentes.filter((s) => !idsConservados.has(s.id));
  if (aQuitar.some((s) => s._count.asistencias > 0)) {
    return res.status(409).json({ error: 'No puedes quitar un horario que ya tiene asistencia registrada.' });
  }

  const resultados = await prisma.$transaction([
    prisma.sesion.deleteMany({ where: { id: { in: aQuitar.map((s) => s.id) } } }),
    ...conservar.map((s) => prisma.sesion.update({ where: { id: s.id }, data: { inicio: s.inicio, fin: s.fin, titulo: s.titulo } })),
    prisma.capacitacion.update({
      where: { id },
      data: {
        ...resto,
        sesiones: { create: sesiones.filter((s) => s.id == null).map(({ inicio, fin, titulo }) => ({ inicio, fin, titulo })) },
      },
      include: incluirCapacitacion,
    }),
  ]);
  res.json({ capacitacion: formatearCapacitacion(resultados.at(-1)) });
});

// Imagen de portada: el cuerpo es el archivo mismo (image/jpeg o image/png, máx. 2 MB).
// Reemplaza la anterior y borra su archivo.
router.put(
  '/:id/portada',
  express.raw({ type: ['image/jpeg', 'image/png'], limit: TAMANO_MAXIMO }),
  async (req, res) => {
    const id = parsearId(req, res);
    if (id === null) return;
    const actual = await buscarPropia(id, req.usuario.id);
    if (!actual) return res.status(404).json({ error: 'Capacitación no encontrada.' });

    const extension = tipoDeImagen(req.body);
    if (!extension) return res.status(400).json({ error: 'Sube una imagen JPG o PNG válida.' });

    const nombre = await guardarPortada(id, req.body, extension);
    const nueva = await prisma.capacitacion.update({
      where: { id },
      data: { portada: nombre },
      include: incluirCapacitacion,
    });
    await borrarPortada(actual.portada);
    res.json({ capacitacion: formatearCapacitacion(nueva) });
  },
);

router.delete('/:id/portada', async (req, res) => {
  const id = parsearId(req, res);
  if (id === null) return;
  const actual = await buscarPropia(id, req.usuario.id);
  if (!actual) return res.status(404).json({ error: 'Capacitación no encontrada.' });

  const nueva = await prisma.capacitacion.update({
    where: { id },
    data: { portada: null },
    include: incluirCapacitacion,
  });
  await borrarPortada(actual.portada);
  res.json({ capacitacion: formatearCapacitacion(nueva) });
});

// Seguimiento (RF-22 a RF-24): inscritos, asistencia por sesión y métricas de la capacitación.
router.get('/:id/seguimiento', async (req, res) => {
  const id = parsearId(req, res);
  if (id === null) return;
  const seguimiento = await construirSeguimiento(id, req.usuario.id);
  if (!seguimiento) return res.status(404).json({ error: 'Capacitación no encontrada.' });
  res.json(seguimiento);
});

const asistenciaSchema = z.object({
  registros: z
    .array(z.object({ inscripcionId: z.number().int(), presente: z.boolean() }))
    .min(1, 'No hay asistencias para registrar.')
    .max(10000),
});

// Registra (o corrige) la asistencia de una sesión. Solo participantes con inscripción confirmada,
// y solo una vez que la sesión inició.
router.put('/:id/sesiones/:sesionId/asistencia', async (req, res) => {
  const id = parsearId(req, res);
  if (id === null) return;
  const sesionId = Number(req.params.sesionId);
  if (!Number.isInteger(sesionId)) return res.status(400).json({ error: 'Identificador inválido.' });

  const datos = asistenciaSchema.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });

  const sesion = await prisma.sesion.findFirst({
    where: { id: sesionId, capacitacionId: id, capacitacion: { organizadorId: Number(req.usuario.id) } },
  });
  if (!sesion) return res.status(404).json({ error: 'Sesión no encontrada.' });
  if (new Date(sesion.inicio) > new Date()) {
    return res.status(409).json({ error: 'Esta sesión aún no inicia; no se puede registrar asistencia.' });
  }

  // Si un participante aparece repetido, vale el último valor.
  const registros = [...new Map(datos.data.registros.map((r) => [r.inscripcionId, r])).values()];
  const validas = await prisma.inscripcion.count({
    where: { id: { in: registros.map((r) => r.inscripcionId) }, capacitacionId: id, estado: 'CONFIRMADA' },
  });
  if (validas !== registros.length) {
    return res.status(400).json({ error: 'Hay inscripciones que no pertenecen a esta capacitación o no están confirmadas.' });
  }

  await prisma.$transaction(
    registros.map((r) =>
      prisma.asistencia.upsert({
        where: { inscripcionId_sesionId: { inscripcionId: r.inscripcionId, sesionId } },
        update: { presente: r.presente },
        create: { inscripcionId: r.inscripcionId, sesionId, presente: r.presente },
      }),
    ),
  );
  res.json(await construirSeguimiento(id, req.usuario.id));
});

// Publicar, ocultar o republicar. Una oculta no admite inscripciones nuevas,
// pero las inscripciones existentes se conservan.
router.post('/:id/estado', async (req, res) => {
  const id = parsearId(req, res);
  if (id === null) return;
  const estado = z.enum(['PUBLICADA', 'OCULTA']).safeParse(req.body?.estado);
  if (!estado.success) return res.status(400).json({ error: 'Estado inválido.' });

  const actual = await buscarPropia(id, req.usuario.id);
  if (!actual) return res.status(404).json({ error: 'Capacitación no encontrada.' });

  if (estado.data === 'PUBLICADA') {
    if (actual.sesiones.length === 0) {
      return res.status(409).json({ error: 'Agrega al menos una fecha y horario antes de publicar.' });
    }
  } else if (actual.estado !== 'PUBLICADA') {
    return res.status(409).json({ error: 'Solo se puede ocultar una capacitación publicada.' });
  }

  const nueva = await prisma.capacitacion.update({
    where: { id },
    data: { estado: estado.data },
    include: incluirCapacitacion,
  });
  res.json({ capacitacion: formatearCapacitacion(nueva) });
});

export default router;
