import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';

// Promedio y cantidad de valoraciones por capacitación: Map(capacitacionId → { promedio, total }).
export async function resumenValoraciones(ids) {
  if (ids.length === 0) return new Map();
  const filas = await prisma.$queryRaw`
    SELECT i."capacitacionId" AS id, AVG(v."puntuacion")::float AS promedio, COUNT(*)::int AS total
    FROM valoraciones v
    JOIN inscripciones i ON i.id = v."inscripcionId"
    WHERE i."capacitacionId" IN (${Prisma.join(ids)})
    GROUP BY i."capacitacionId"`;
  return new Map(filas.map((f) => [f.id, { promedio: Math.round(f.promedio * 10) / 10, total: f.total }]));
}

// Agrega valoracionPromedio (null si no hay) y valoraciones (cantidad) a cada capacitación formateada.
export async function conValoraciones(lista) {
  const resumen = await resumenValoraciones(lista.map((c) => c.id));
  return lista.map((c) => ({
    ...c,
    valoracionPromedio: resumen.get(c.id)?.promedio ?? null,
    valoraciones: resumen.get(c.id)?.total ?? 0,
  }));
}
