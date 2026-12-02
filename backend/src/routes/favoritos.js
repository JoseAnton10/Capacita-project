import { Router } from 'express';
import { prisma } from '../db.js';
import { requiereAuth, requiereRol } from '../middleware/auth.js';
import { formatearCapacitacion, incluirCapacitacion } from '../lib/capacitaciones.js';
import { conValoraciones } from '../lib/valoraciones.js';

// Capacitaciones guardadas ("favoritos") del participante.
const router = Router();
router.use(requiereAuth, requiereRol('PARTICIPANTE'));

function parsearId(req, res) {
  const id = Number(req.params.capacitacionId);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return null;
  }
  return id;
}

// Lista las guardadas, la más reciente primero. Las que se ocultaron o volvieron a borrador no se muestran
// (siguen guardadas: reaparecen si se republican).
router.get('/', async (req, res) => {
  const guardadas = await prisma.favorito.findMany({
    where: { usuarioId: Number(req.usuario.id), capacitacion: { estado: 'PUBLICADA' } },
    include: { capacitacion: { include: incluirCapacitacion } },
    orderBy: { creadoEn: 'desc' },
  });
  const lista = await conValoraciones(guardadas.map((g) => formatearCapacitacion(g.capacitacion)));
  res.json({ capacitaciones: lista.map((c) => ({ ...c, favorito: true })) });
});

// Guardar. Es idempotente: guardar dos veces lo mismo no da error.
router.put('/:capacitacionId', async (req, res) => {
  const capacitacionId = parsearId(req, res);
  if (capacitacionId === null) return;
  const existe = await prisma.capacitacion.findFirst({ where: { id: capacitacionId, estado: 'PUBLICADA' }, select: { id: true } });
  if (!existe) return res.status(404).json({ error: 'Capacitación no encontrada.' });

  const usuarioId = Number(req.usuario.id);
  await prisma.favorito.upsert({
    where: { usuarioId_capacitacionId: { usuarioId, capacitacionId } },
    update: {},
    create: { usuarioId, capacitacionId },
  });
  res.json({ favorito: true });
});

// Quitar de guardadas. También es idempotente.
router.delete('/:capacitacionId', async (req, res) => {
  const capacitacionId = parsearId(req, res);
  if (capacitacionId === null) return;
  await prisma.favorito.deleteMany({ where: { usuarioId: Number(req.usuario.id), capacitacionId } });
  res.json({ favorito: false });
});

export default router;
