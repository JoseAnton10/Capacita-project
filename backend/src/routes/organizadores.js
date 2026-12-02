import express, { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { authOpcional, requiereAuth, requiereRol } from '../middleware/auth.js';
import { ordenar } from '../lib/catalogo.js';
import { formatearCapacitacion, incluirCapacitacion, nombreOrganizador, yaTermino } from '../lib/capacitaciones.js';
import { conFavorito } from '../lib/favoritos.js';
import { borrarFoto, guardarFoto, urlFoto } from '../lib/fotosPerfil.js';
import { TAMANO_MAXIMO, tipoDeImagen } from '../lib/portadas.js';
import { conValoraciones } from '../lib/valoraciones.js';

// Perfil público del capacitador o institución (reputación y cursos) y edición del propio perfil.
const router = Router();

const textoOpcional = (max) => z.string().trim().max(max).nullish().transform((v) => v || null);

const perfilSchema = z
  .object({
    tipoOrganizador: z.enum(['PERSONA', 'INSTITUCION'], { error: 'Indica si eres una persona o una institución.' }),
    nombreOrganizacion: textoOpcional(100),
    biografia: textoOpcional(600),
  })
  .refine((d) => d.tipoOrganizador !== 'INSTITUCION' || (d.nombreOrganizacion && d.nombreOrganizacion.length >= 2), {
    message: 'Indica el nombre de la institución.',
    path: ['nombreOrganizacion'],
  })
  // Una persona no tiene nombre de organización: si cambia de tipo, se limpia.
  .transform((d) => (d.tipoOrganizador === 'PERSONA' ? { ...d, nombreOrganizacion: null } : d));

const campos = {
  id: true, nombres: true, apellidos: true, tipoOrganizador: true, nombreOrganizacion: true,
  biografia: true, foto: true, creadoEn: true,
};

const formatoPropio = (u) => ({
  id: u.id,
  nombres: u.nombres,
  apellidos: u.apellidos,
  tipoOrganizador: u.tipoOrganizador,
  nombreOrganizacion: u.nombreOrganizacion,
  biografia: u.biografia,
  fotoUrl: urlFoto(u.foto),
  nombreVisible: nombreOrganizador(u),
});

// ---- Edición del propio perfil (solo capacitadores). Va antes de "/:id" para que "yo" no se tome como id. ----
const propio = [requiereAuth, requiereRol('CAPACITADOR')];

router.get('/yo', ...propio, async (req, res) => {
  const u = await prisma.usuario.findUnique({ where: { id: Number(req.usuario.id) }, select: campos });
  res.json({ perfil: formatoPropio(u) });
});

router.put('/yo', ...propio, async (req, res) => {
  const datos = perfilSchema.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });
  const u = await prisma.usuario.update({ where: { id: Number(req.usuario.id) }, data: datos.data, select: campos });
  res.json({ perfil: formatoPropio(u) });
});

// Foto o logo: el cuerpo es el archivo mismo (image/jpeg o image/png, máx. 2 MB). Reemplaza la anterior.
router.put('/yo/foto', ...propio, express.raw({ type: ['image/jpeg', 'image/png'], limit: TAMANO_MAXIMO }), async (req, res) => {
  const extension = tipoDeImagen(req.body);
  if (!extension) return res.status(400).json({ error: 'Sube una imagen JPG o PNG válida.' });

  const id = Number(req.usuario.id);
  const actual = await prisma.usuario.findUnique({ where: { id }, select: { foto: true } });
  const nombre = await guardarFoto(id, req.body, extension);
  const u = await prisma.usuario.update({ where: { id }, data: { foto: nombre }, select: campos });
  await borrarFoto(actual.foto);
  res.json({ perfil: formatoPropio(u) });
});

router.delete('/yo/foto', ...propio, async (req, res) => {
  const id = Number(req.usuario.id);
  const actual = await prisma.usuario.findUnique({ where: { id }, select: { foto: true } });
  const u = await prisma.usuario.update({ where: { id }, data: { foto: null }, select: campos });
  await borrarFoto(actual.foto);
  res.json({ perfil: formatoPropio(u) });
});

// ---- Perfil público (sin sesión) ----
// Muestra solo lo que ya es público: nombre, foto, descripción, cursos publicados y reputación.
// Nunca expone el correo. Las métricas cuentan únicamente capacitaciones PUBLICADAS.
router.get('/:id', authOpcional, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido.' });

  const u = await prisma.usuario.findFirst({ where: { id, rol: 'CAPACITADOR' }, select: campos });
  if (!u) return res.status(404).json({ error: 'Perfil no encontrado.' });

  const publicadas = await prisma.capacitacion.findMany({
    where: { organizadorId: id, estado: 'PUBLICADA' },
    include: incluirCapacitacion,
  });
  const deEstosCursos = { inscripcion: { capacitacion: { organizadorId: id, estado: 'PUBLICADA' } } };
  const [estudiantes, agregado, recientes] = await Promise.all([
    prisma.inscripcion.findMany({
      where: { estado: 'CONFIRMADA', capacitacion: { organizadorId: id, estado: 'PUBLICADA' } },
      select: { usuarioId: true },
      distinct: ['usuarioId'],
    }),
    prisma.valoracion.aggregate({ where: deEstosCursos, _avg: { puntuacion: true }, _count: { _all: true } }),
    prisma.valoracion.findMany({
      where: deEstosCursos,
      orderBy: { creadaEn: 'desc' },
      take: 6,
      include: {
        inscripcion: {
          select: {
            usuario: { select: { nombres: true, apellidos: true } },
            capacitacion: { select: { id: true, nombre: true } },
          },
        },
      },
    }),
  ]);

  const promedio = agregado._avg.puntuacion;
  const capacitaciones = await conFavorito(
    await conValoraciones(ordenar(publicadas, 'proximas').map(formatearCapacitacion)),
    req.usuario?.id,
  );

  res.json({
    organizador: {
      id: u.id,
      nombre: nombreOrganizador(u),
      tipo: u.tipoOrganizador,
      biografia: u.biografia,
      fotoUrl: urlFoto(u.foto),
      miembroDesde: u.creadoEn,
      metricas: {
        cursosPublicados: publicadas.length,
        cursosDictados: publicadas.filter((c) => yaTermino(c.sesiones)).length,
        estudiantes: estudiantes.length,
        valoracionPromedio: promedio == null ? null : Math.round(promedio * 10) / 10,
        valoraciones: agregado._count._all,
      },
    },
    capacitaciones,
    // Autor abreviado ("Luis C."), igual que en el detalle de cada curso.
    resenas: recientes.map((v) => ({
      puntuacion: v.puntuacion,
      comentario: v.comentario,
      creadaEn: v.creadaEn,
      autor: `${v.inscripcion.usuario.nombres} ${v.inscripcion.usuario.apellidos.charAt(0)}.`,
      capacitacion: v.inscripcion.capacitacion,
    })),
  });
});

export default router;
