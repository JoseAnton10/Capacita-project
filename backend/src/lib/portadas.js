import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Imágenes de portada de las capacitaciones. Se guardan en disco y la base de datos
// solo conserva el nombre del archivo. En producción, UPLOADS_DIR debe apuntar a un
// volumen persistente (o sustituirse por almacenamiento externo tipo S3/Cloudinary).
export const TAMANO_MAXIMO = 2 * 1024 * 1024; // 2 MB
export const CARPETA_PORTADAS = path.resolve(
  process.env.UPLOADS_DIR ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads'),
  'portadas',
);

// El tipo real se deduce de los primeros bytes, no del encabezado que declara el cliente.
export function tipoDeImagen(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  return null;
}

export async function guardarPortada(capacitacionId, buffer, extension) {
  await mkdir(CARPETA_PORTADAS, { recursive: true });
  const nombre = `${capacitacionId}-${randomBytes(6).toString('hex')}.${extension}`;
  await writeFile(path.join(CARPETA_PORTADAS, nombre), buffer);
  return nombre;
}

// Borra el archivo si existe; nunca falla (un archivo huérfano no debe romper la operación).
export async function borrarPortada(nombre) {
  if (!nombre || nombre !== path.basename(nombre)) return;
  await unlink(path.join(CARPETA_PORTADAS, nombre)).catch(() => {});
}

export const urlPortada = (nombre) => (nombre ? `/api/portadas/${nombre}` : null);
