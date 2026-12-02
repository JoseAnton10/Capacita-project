import { prisma } from '../db.js';

// Agrega favorito (true/false) a cada capacitación formateada, según el usuario con sesión.
// Sin sesión, todas quedan en false.
export async function conFavorito(lista, usuarioId) {
  if (!usuarioId || lista.length === 0) return lista.map((c) => ({ ...c, favorito: false }));
  const guardados = await prisma.favorito.findMany({
    where: { usuarioId: Number(usuarioId), capacitacionId: { in: lista.map((c) => c.id) } },
    select: { capacitacionId: true },
  });
  const ids = new Set(guardados.map((f) => f.capacitacionId));
  return lista.map((c) => ({ ...c, favorito: ids.has(c.id) }));
}
