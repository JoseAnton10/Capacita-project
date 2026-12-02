import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { requiereAuth } from '../middleware/auth.js';

const router = Router();

// Mismas reglas que muestra el formulario: 8+ caracteres, una mayúscula, un número y un símbolo.
const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .regex(/[A-ZÁÉÍÓÚÑ]/, 'La contraseña debe incluir una mayúscula.')
  .regex(/\d/, 'La contraseña debe incluir un número.')
  .regex(/[^A-Za-z0-9ÁÉÍÓÚáéíóúÑñ\s]/, 'La contraseña debe incluir un símbolo.');

const emailSchema = z.email('Correo inválido.').transform((e) => e.trim().toLowerCase());

// HU-01: el rol se elige explícitamente al registrarse (sin valor por defecto).
// El rol ADMINISTRADOR nunca se puede autoasignar desde el registro.
const registroSchema = z.object({
  email: emailSchema,
  nombres: z.string().trim().min(1, 'Los nombres son obligatorios.'),
  apellidos: z.string().trim().min(1, 'Los apellidos son obligatorios.'),
  password: passwordSchema,
  rol: z.enum(['PARTICIPANTE', 'CAPACITADOR'], { error: 'Selecciona un rol.' }),
});

const loginSchema = z.object({
  email: z.email('Correo inválido.').transform((e) => e.trim().toLowerCase()),
  password: z.string().min(1, 'Ingresa tu contraseña.'),
  // El diseño pide elegir el rol al ingresar: debe coincidir con el de la cuenta.
  rol: z.enum(['PARTICIPANTE', 'CAPACITADOR', 'ADMINISTRADOR']).optional(),
});

function usuarioPublico(u) {
  return { id: u.id, email: u.email, nombres: u.nombres, apellidos: u.apellidos, rol: u.rol };
}

function firmarToken(u) {
  return jwt.sign({ rol: u.rol }, config.jwtSecret, {
    subject: String(u.id),
    expiresIn: config.jwtExpiresIn,
  });
}

router.post('/registro', async (req, res) => {
  const datos = registroSchema.safeParse(req.body);
  if (!datos.success) {
    return res.status(400).json({ error: datos.error.issues[0].message, campos: datos.error.issues });
  }
  const { email, nombres, apellidos, password, rol } = datos.data;

  const existente = await prisma.usuario.findUnique({ where: { email } });
  if (existente) {
    return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const usuario = await prisma.usuario.create({
    data: { email, nombres, apellidos, passwordHash, rol },
  });
  // Sin token: tras registrarse, el diseño lleva a "Registro exitoso" y luego a iniciar sesión.
  res.status(201).json({ usuario: usuarioPublico(usuario) });
});

router.post('/login', async (req, res) => {
  const datos = loginSchema.safeParse(req.body);
  if (!datos.success) {
    return res.status(400).json({ error: datos.error.issues[0].message });
  }
  const { email, password, rol } = datos.data;

  const usuario = await prisma.usuario.findUnique({ where: { email } });
  // Mismo mensaje para correo inexistente o contraseña errónea (no revela qué falló).
  const valido = usuario && (await bcrypt.compare(password, usuario.passwordHash));
  if (!valido) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  if (rol && rol !== usuario.rol) {
    return res.status(403).json({ error: 'Tu cuenta no corresponde al rol seleccionado.' });
  }
  res.json({ token: firmarToken(usuario), usuario: usuarioPublico(usuario) });
});

// Para el aviso "Correo disponible" del formulario de registro.
router.get('/correo-disponible', async (req, res) => {
  const email = z.email().safeParse(String(req.query.email ?? '').trim().toLowerCase());
  if (!email.success) return res.status(400).json({ error: 'Correo inválido.' });
  const existente = await prisma.usuario.findUnique({ where: { email: email.data }, select: { id: true } });
  res.json({ disponible: !existente });
});

router.get('/yo', requiereAuth, async (req, res) => {
  const usuario = await prisma.usuario.findUnique({ where: { id: Number(req.usuario.id) } });
  if (!usuario) return res.status(401).json({ error: 'La cuenta ya no existe.' });
  res.json({ usuario: usuarioPublico(usuario) });
});

// ---------- Perfil (RF-04) ----------
// El correo no se puede cambiar: es el identificador de la cuenta (decisión pendiente de confirmar).
const perfilSchema = z.object({
  nombres: z.string().trim().min(1, 'Los nombres son obligatorios.').max(80, 'Los nombres son demasiado largos.'),
  apellidos: z.string().trim().min(1, 'Los apellidos son obligatorios.').max(80, 'Los apellidos son demasiado largos.'),
});

router.put('/perfil', requiereAuth, async (req, res) => {
  const datos = perfilSchema.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });
  const usuario = await prisma.usuario.update({ where: { id: Number(req.usuario.id) }, data: datos.data });
  res.json({ usuario: usuarioPublico(usuario) });
});

const cambioPasswordSchema = z.object({
  actual: z.string().min(1, 'Ingresa tu contraseña actual.'),
  nueva: passwordSchema,
});

router.post('/cambiar-password', requiereAuth, async (req, res) => {
  const datos = cambioPasswordSchema.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });
  const { actual, nueva } = datos.data;

  const usuario = await prisma.usuario.findUnique({ where: { id: Number(req.usuario.id) } });
  if (!usuario) return res.status(401).json({ error: 'La cuenta ya no existe.' });
  if (!(await bcrypt.compare(actual, usuario.passwordHash))) {
    return res.status(400).json({ error: 'La contraseña actual no es correcta.' });
  }
  if (actual === nueva) return res.status(400).json({ error: 'La nueva contraseña debe ser distinta de la actual.' });

  await prisma.usuario.update({ where: { id: usuario.id }, data: { passwordHash: await bcrypt.hash(nueva, 10) } });
  res.json({ mensaje: 'Contraseña actualizada.' });
});

// ---------- Recuperación de contraseña (HU-04, pendiente de definir en el análisis) ----------
// Propuesta: enlace de un solo uso que vence en 30 minutos. No hay servicio de correo real: con
// CORREO_SIMULADO=true el "correo" se muestra en la respuesta y en la consola del servidor (solo desarrollo).
const VIGENCIA_ENLACE_MS = 30 * 60 * 1000;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const ENLACE_INVALIDO = 'El enlace no es válido o ya venció. Solicita uno nuevo.';

const buscarTokenVigente = (token) =>
  prisma.tokenRecuperacion.findFirst({
    where: { tokenHash: hashToken(String(token)), usadoEn: null, expiraEn: { gt: new Date() } },
  });

router.post('/recuperar', async (req, res) => {
  const datos = z.object({ email: emailSchema }).safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });

  // La respuesta es la misma exista o no la cuenta, para no revelar qué correos están registrados.
  const respuesta = { mensaje: 'Si el correo está registrado, enviaremos un enlace para restablecer la contraseña. Vence en 30 minutos.' };
  const usuario = await prisma.usuario.findUnique({ where: { email: datos.data.email } });
  if (!usuario) return res.json(respuesta);

  const token = randomBytes(32).toString('base64url');
  await prisma.$transaction([
    prisma.tokenRecuperacion.deleteMany({ where: { usuarioId: usuario.id, usadoEn: null } }),
    prisma.tokenRecuperacion.create({
      data: { usuarioId: usuario.id, tokenHash: hashToken(token), expiraEn: new Date(Date.now() + VIGENCIA_ENLACE_MS) },
    }),
  ]);

  const enlace = `${config.frontendUrl}/restablecer/${token}`;
  if (config.correoSimulado) {
    console.log(`[correo simulado] Recuperación de contraseña para ${usuario.email}: ${enlace}`);
    return res.json({ ...respuesta, correoSimulado: { para: usuario.email, enlace } });
  }
  // Producción: aquí se enviaría el correo real (proveedor por definir). Mientras tanto no se entrega el enlace.
  console.warn('Recuperación solicitada, pero no hay proveedor de correo configurado: el enlace no se envió.');
  res.json(respuesta);
});

router.get('/restablecer/:token', async (req, res) => {
  const vigente = await buscarTokenVigente(req.params.token);
  if (!vigente) return res.status(400).json({ valido: false, error: ENLACE_INVALIDO });
  res.json({ valido: true });
});

router.post('/restablecer', async (req, res) => {
  const datos = z.object({ token: z.string().min(1, ENLACE_INVALIDO), password: passwordSchema }).safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: datos.error.issues[0].message });

  const vigente = await buscarTokenVigente(datos.data.token);
  if (!vigente) return res.status(400).json({ error: ENLACE_INVALIDO });

  const passwordHash = await bcrypt.hash(datos.data.password, 10);
  await prisma.$transaction([
    prisma.usuario.update({ where: { id: vigente.usuarioId }, data: { passwordHash } }),
    prisma.tokenRecuperacion.update({ where: { id: vigente.id }, data: { usadoEn: new Date() } }),
    // Cualquier otro enlace pendiente de esa cuenta deja de servir.
    prisma.tokenRecuperacion.deleteMany({ where: { usuarioId: vigente.usuarioId, usadoEn: null } }),
  ]);
  res.json({ mensaje: 'Contraseña restablecida. Ya puedes iniciar sesión.' });
});

export default router;
