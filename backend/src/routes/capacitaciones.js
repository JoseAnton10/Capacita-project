import { Router } from 'express';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { authOpcional } from '../middleware/auth.js';
import { generarCalendario, nombreArchivoCalendario } from '../lib/calendario.js';
import { leerParametros, ordenar } from '../lib/catalogo.js';
import { formatearCapacitacion, incluirCapacitacion, nombreOrganizador } from '../lib/capacitaciones.js';
import { conFavorito } from '../lib/favoritos.js';
import { conValoraciones, resumenValoraciones } from '../lib/valoraciones.js';

const router = Router();

// HU-07: catálogo público (visitantes incluidos). Solo capacitaciones PUBLICADAS.
// Filtros opcionales: q, categoria, tema, ciudad, nivel, precioMax, desde y hasta (fechas de sus sesiones).
// Orden (orden): proximas (por defecto), recientes, precio_asc, precio_desc, valoradas.
// Paginación: pagina (desde 1) y limite (por defecto 12, máximo 48).
router.get('/', authOpcional, async (req, res) => {
  const { where, orden, pagina, limite } = leerParametros(req.query);

  // 1) Datos mínimos de todo lo que coincide, para ordenar; 2) detalle solo de la página pedida.
  const filas = await prisma.capacitacion.findMany({
    where,
    select: { id: true, precio: true, creadoEn: true, sesiones: { select: { inicio: true }, orderBy: { inicio: 'asc' } } },
  });
  const resumen = orden === 'valoradas' ? await resumenValoraciones(filas.map((f) => f.id)) : undefined;
  const ordenadas = ordenar(filas, orden, resumen);
  const idsPagina = ordenadas.slice((pagina - 1) * limite, pagina * limite).map((f) => f.id);

  const completas = await prisma.capacitacion.findMany({ where: { id: { in: idsPagina } }, include: incluirCapacitacion });
  const porId = new Map(completas.map((c) => [c.id, c]));
  const formateadas = idsPagina.map((id) => porId.get(id)).filter(Boolean).map(formatearCapacitacion);
  const lista = await conFavorito(await conValoraciones(formateadas), req.usuario?.id);

  res.json({ capacitaciones: lista, total: ordenadas.length, pagina, limite, hayMas: pagina * limite < ordenadas.length });
});

// Valores disponibles para los filtros (categorías, temas y ciudades de lo publicado).
router.get('/filtros', async (_req, res) => {
  const filas = await prisma.capacitacion.findMany({
    where: { estado: 'PUBLICADA' },
    select: { categoria: true, tema: true, ciudad: true },
  });
  const unicos = (campo) => [...new Set(filas.map((f) => f[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  res.json({ categorias: unicos('categoria'), temas: unicos('tema'), ciudades: unicos('ciudad') });
});

const enlaceDelCurso = (id) => `${config.frontendUrl}/capacitaciones/${id}`;

// Agregar al calendario: archivo .ics con las sesiones que aún no terminaron. Es público, como el detalle.
router.get('/:id/calendario.ics', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido.' });

  const c = await prisma.capacitacion.findFirst({ where: { id, estado: 'PUBLICADA' }, include: incluirCapacitacion });
  if (!c) return res.status(404).json({ error: 'Capacitación no encontrada.' });

  const contenido = generarCalendario({
    capacitacion: c,
    organizador: nombreOrganizador(c.organizador),
    sesiones: c.sesiones,
    url: enlaceDelCurso(c.id),
  });
  if (!contenido) return res.status(404).json({ error: 'Esta capacitación ya no tiene sesiones por venir.' });

  res.set({
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': `attachment; filename="${nombreArchivoCalendario(c.nombre)}"`,
  });
  res.send(contenido);
});

// Detalle público. Si quien consulta es un usuario con sesión, incluye su inscripción (si existe)
// y si guardó la capacitación como favorita.
router.get('/:id', authOpcional, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido.' });

  const c = await prisma.capacitacion.findFirst({
    where: { id, estado: 'PUBLICADA' },
    include: incluirCapacitacion,
  });
  if (!c) return res.status(404).json({ error: 'Capacitación no encontrada.' });

  let miInscripcion = null;
  if (req.usuario) {
    miInscripcion = await prisma.inscripcion.findUnique({
      where: { usuarioId_capacitacionId: { usuarioId: Number(req.usuario.id), capacitacionId: id } },
      include: { pago: true },
    });
  }
  const [conPromedio] = await conValoraciones([formatearCapacitacion(c)]);
  const [capacitacion] = await conFavorito([conPromedio], req.usuario?.id);
  const valoraciones = await prisma.valoracion.findMany({
    where: { inscripcion: { capacitacionId: id } },
    include: { inscripcion: { select: { usuario: { select: { nombres: true, apellidos: true } } } } },
    orderBy: { creadaEn: 'desc' },
    take: 20,
  });
  // Autor abreviado ("Luis C.") para no exponer apellidos completos en una página pública.
  const resenas = valoraciones.map((v) => ({
    puntuacion: v.puntuacion,
    comentario: v.comentario,
    creadaEn: v.creadaEn,
    autor: `${v.inscripcion.usuario.nombres} ${v.inscripcion.usuario.apellidos.charAt(0)}.`,
  }));
  res.json({ capacitacion, resenas, miInscripcion });
});

export default router;
