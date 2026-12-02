// Levanta un PostgreSQL local SOLO para desarrollo (no requiere instalar nada).
// Los datos viven en backend/.pgdata (ignorado por git).
// En producción se usa un Postgres administrado (Neon, Supabase, etc.) vía DATABASE_URL.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.pgdata');
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'capacita',
  password: 'capacita',
  port: 5433,
  persistent: true,
  // UTF-8 obligatorio: la locale de Windows usaría WIN1252 y fallaría con tildes y emojis.
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

const primeraVez = !existsSync(path.join(dataDir, 'PG_VERSION'));
if (primeraVez) await pg.initialise();
await pg.start();
if (primeraVez) await pg.createDatabase('capacita');

console.log('PostgreSQL de desarrollo listo en postgresql://capacita:capacita@localhost:5433/capacita');
console.log('Ctrl+C para detenerlo.');

const detener = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', detener);
process.on('SIGTERM', detener);
