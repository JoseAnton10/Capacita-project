// Portadas de las capacitaciones DEMO (ilustraciones propias, sin derechos de terceros).
// Las imágenes viven en prisma/portadas-demo/; al asignarlas se copian a la carpeta de
// subidas (uploads/portadas) igual que cuando un docente sube una portada desde la web.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { borrarPortada, guardarPortada } from '../src/lib/portadas.js';

const CARPETA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'portadas-demo');

export const PORTADAS_DEMO = {
  'Análisis de Datos con Python': 'analisis-datos-python.png',
  'Gestión de Proyectos Ágiles': 'gestion-proyectos-agiles.png',
  'Ciberseguridad para Equipos': 'ciberseguridad-equipos.png',
  'Diseño UX/UI desde Cero': 'diseno-ux-ui.png',
  'Fundamentos de Desarrollo Web': 'desarrollo-web.png',
  'Liderazgo y Comunicación': 'liderazgo-comunicacion.png',
  'Excel Aplicado a Reportes': 'excel-reportes.png',
  'Redacción Profesional': 'redaccion-profesional.png',
};

// Asigna la portada demo a una capacitación (por su nombre). Reemplaza la anterior si la había.
// Devuelve el nombre del archivo guardado, o null si ese curso no tiene portada demo.
export async function asignarPortadaDemo(prisma, capacitacion) {
  const archivo = PORTADAS_DEMO[capacitacion.nombre];
  if (!archivo) return null;
  const buffer = await readFile(path.join(CARPETA, archivo));
  const nombre = await guardarPortada(capacitacion.id, buffer, 'png');
  await prisma.capacitacion.update({ where: { id: capacitacion.id }, data: { portada: nombre } });
  if (capacitacion.portada) await borrarPortada(capacitacion.portada);
  return nombre;
}
