import { Router } from 'express';
import { requiereAuth, requiereRol } from '../middleware/auth.js';
import { aCsv } from '../lib/csv.js';
import {
  filtrosValidos, listarCapacitaciones, listarOperaciones, listarUsuarios, resumenGeneral,
} from '../lib/admin.js';

// Supervisión del administrador (RF-25): resumen, usuarios, capacitaciones, operaciones y reportes.
// Solo lectura: el alcance de la gestión administrativa de usuarios está pendiente de confirmar (informe).
const router = Router();
router.use(requiereAuth, requiereRol('ADMINISTRADOR'));

const texto = (v) => String(v ?? '').trim();

// Lee un filtro de enumeración; devuelve undefined si no vino y null si el valor es inválido.
function enumeracion(valor, permitidos) {
  const v = texto(valor);
  if (!v) return undefined;
  return permitidos.includes(v) ? v : null;
}

function fecha(valor, finDeDia = false) {
  const v = texto(valor);
  if (!v) return undefined;
  const d = new Date(`${v}T${finDeDia ? '23:59:59.999' : '00:00:00.000'}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Cada lector valida los filtros de la URL y devuelve { error } o { datos }.
const lectores = {
  usuarios: async (q) => {
    const rol = enumeracion(q.rol, filtrosValidos.ROLES);
    if (rol === null) return { error: 'Rol inválido.' };
    return { datos: await listarUsuarios({ rol, q: texto(q.q) }) };
  },
  capacitaciones: async (q) => {
    const estado = enumeracion(q.estado, filtrosValidos.ESTADOS_CAP);
    if (estado === null) return { error: 'Estado inválido.' };
    return { datos: await listarCapacitaciones({ estado, q: texto(q.q) }) };
  },
  operaciones: async (q) => {
    const estado = enumeracion(q.estado, filtrosValidos.ESTADOS_INSC);
    const desde = fecha(q.desde);
    const hasta = fecha(q.hasta, true);
    if (estado === null) return { error: 'Estado inválido.' };
    if (desde === null || hasta === null) return { error: 'Fecha inválida (usa AAAA-MM-DD).' };
    return { datos: await listarOperaciones({ estado, desde, hasta, q: texto(q.q) }) };
  },
};

const columnasCsv = {
  usuarios: [
    { titulo: 'ID', valor: (f) => f.id },
    { titulo: 'Nombres', valor: (f) => f.nombres },
    { titulo: 'Apellidos', valor: (f) => f.apellidos },
    { titulo: 'Correo', valor: (f) => f.email },
    { titulo: 'Rol', valor: (f) => f.rol },
    { titulo: 'Registrado', valor: (f) => f.creadoEn },
    { titulo: 'Capacitaciones creadas', valor: (f) => f.capacitaciones },
    { titulo: 'Inscripciones', valor: (f) => f.inscripciones },
  ],
  capacitaciones: [
    { titulo: 'ID', valor: (f) => f.id },
    { titulo: 'Capacitación', valor: (f) => f.nombre },
    { titulo: 'Capacitador', valor: (f) => f.organizador },
    { titulo: 'Categoría', valor: (f) => f.categoria },
    { titulo: 'Estado', valor: (f) => f.estado },
    { titulo: 'Fase', valor: (f) => f.fase },
    { titulo: 'Primera sesión', valor: (f) => f.primeraSesion },
    { titulo: 'Horas', valor: (f) => f.horas },
    { titulo: 'Precio (S/)', valor: (f) => f.precio },
    { titulo: 'Capacidad', valor: (f) => f.capacidadMaxima },
    { titulo: 'Inscritos', valor: (f) => f.inscritos },
    { titulo: 'Confirmados', valor: (f) => f.confirmados },
    { titulo: 'Ingresos simulados (S/)', valor: (f) => f.ingresos },
    { titulo: 'Reembolsado simulado (S/)', valor: (f) => f.reembolsado },
    { titulo: 'Valoraciones', valor: (f) => f.valoraciones },
    { titulo: 'Valoración promedio', valor: (f) => f.valoracionPromedio },
  ],
  operaciones: [
    { titulo: 'ID', valor: (f) => f.id },
    { titulo: 'Fecha', valor: (f) => f.creadaEn },
    { titulo: 'Participante', valor: (f) => f.participante },
    { titulo: 'Correo', valor: (f) => f.email },
    { titulo: 'Capacitación', valor: (f) => f.capacitacion },
    { titulo: 'Estado de inscripción', valor: (f) => f.estado },
    { titulo: 'Estado de pago', valor: (f) => f.pago?.estado },
    { titulo: 'Monto simulado (S/)', valor: (f) => f.pago?.monto },
    { titulo: 'Método', valor: (f) => f.pago?.metodo },
    { titulo: 'Comprobante simulado', valor: (f) => f.pago?.referencia },
  ],
};

router.get('/resumen', async (_req, res) => {
  res.json(await resumenGeneral());
});

for (const tipo of Object.keys(lectores)) {
  router.get(`/${tipo}`, async (req, res) => {
    const r = await lectores[tipo](req.query);
    if (r.error) return res.status(400).json({ error: r.error });
    res.json({ [tipo]: r.datos });
  });
}

// Reportes descargables: /reportes/usuarios.csv | capacitaciones.csv | operaciones.csv (mismos filtros).
router.get('/reportes/:archivo', async (req, res) => {
  const tipo = req.params.archivo.replace(/\.csv$/, '');
  if (!lectores[tipo]) return res.status(404).json({ error: 'Reporte no encontrado.' });
  const r = await lectores[tipo](req.query);
  if (r.error) return res.status(400).json({ error: r.error });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="capacita-${tipo}.csv"`);
  res.send(aCsv(r.datos, columnasCsv[tipo]));
});

export default router;
