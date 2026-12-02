import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { CARPETA_PERFILES } from './lib/fotosPerfil.js';
import { CARPETA_PORTADAS } from './lib/portadas.js';
import authRoutes from './routes/auth.js';
import capacitacionesRoutes from './routes/capacitaciones.js';
import misCapacitacionesRoutes from './routes/misCapacitaciones.js';
import inscripcionesRoutes from './routes/inscripciones.js';
import certificadosRoutes from './routes/certificados.js';
import favoritosRoutes from './routes/favoritos.js';
import organizadoresRoutes from './routes/organizadores.js';
import adminRoutes from './routes/admin.js';

export const app = express();

app.use(cors({ origin: config.frontendUrl }));
app.use(express.json());

app.get('/api/salud', (_req, res) => res.json({ ok: true }));
// Portadas: el nombre del archivo lleva un sufijo aleatorio, así que se puede cachear sin riesgo.
app.use('/api/portadas', express.static(CARPETA_PORTADAS, {
  maxAge: '30d',
  immutable: true,
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
}));
// Fotos de perfil: mismo criterio que las portadas (nombre con sufijo aleatorio, cacheable).
app.use('/api/perfiles', express.static(CARPETA_PERFILES, {
  maxAge: '30d',
  immutable: true,
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
}));
app.use('/api/auth', authRoutes);
app.use('/api/capacitaciones', capacitacionesRoutes);
app.use('/api/mis-capacitaciones', misCapacitacionesRoutes);
app.use('/api/inscripciones', inscripcionesRoutes);
app.use('/api/certificados', certificadosRoutes);
app.use('/api/favoritos', favoritosRoutes);
app.use('/api/organizadores', organizadoresRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

// Manejador central de errores (Express 5 reenvía aquí los errores de funciones async).
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'La imagen supera el máximo de 2 MB.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});
