import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Fotos y logos de los perfiles públicos. Mismo esquema que las portadas: el archivo vive en disco con un
// sufijo aleatorio y la base de datos solo guarda su nombre. El tipo y el tamaño se validan con las
// funciones de portadas.js (tipoDeImagen, TAMANO_MAXIMO). En producción, UPLOADS_DIR debe ser un volumen persistente.
export const CARPETA_PERFILES = path.resolve(
  process.env.UPLOADS_DIR ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads'),
  'perfiles',
);

export async function guardarFoto(usuarioId, buffer, extension) {
  await mkdir(CARPETA_PERFILES, { recursive: true });
  const nombre = `${usuarioId}-${randomBytes(6).toString('hex')}.${extension}`;
  await writeFile(path.join(CARPETA_PERFILES, nombre), buffer);
  return nombre;
}

// Borra el archivo si existe; nunca falla (un archivo huérfano no debe romper la operación).
export async function borrarFoto(nombre) {
  if (!nombre || nombre !== path.basename(nombre)) return;
  await unlink(path.join(CARPETA_PERFILES, nombre)).catch(() => {});
}

export const urlFoto = (nombre) => (nombre ? `/api/perfiles/${nombre}` : null);
