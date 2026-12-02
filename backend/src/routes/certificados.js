import { Router } from 'express';
import { prisma } from '../db.js';
import { duracionHoras, nombreOrganizador, seleccionOrganizador } from '../lib/capacitaciones.js';
import { progresoInscripcion } from '../lib/progreso.js';
import { generarCertificadoPdf } from '../lib/certificadoPdf.js';

// Verificación pública (RF-17) y descarga del certificado. No requieren sesión:
// el código de verificación es la prueba de autenticidad y solo expone nombre, curso y fechas.
const router = Router();

async function buscarPorCodigo(codigoCrudo) {
  const codigo = String(codigoCrudo).trim().toUpperCase();
  const cert = await prisma.certificado.findUnique({
    where: { codigoVerificacion: codigo },
    include: {
      inscripcion: {
        include: {
          usuario: { select: { nombres: true, apellidos: true } },
          asistencias: true,
          capacitacion: {
            include: {
              organizador: { select: seleccionOrganizador },
              sesiones: { orderBy: { inicio: 'asc' } },
            },
          },
        },
      },
    },
  });
  if (!cert) return null;

  const { inscripcion: i } = cert;
  const { capacitacion: c } = i;
  return {
    codigo: cert.codigoVerificacion,
    participante: `${i.usuario.nombres} ${i.usuario.apellidos}`,
    capacitacion: c.nombre,
    organizador: nombreOrganizador(c.organizador),
    horas: duracionHoras(c.sesiones),
    desde: c.sesiones[0].inicio,
    hasta: c.sesiones.at(-1).fin,
    emitidoEn: cert.emitidoEn,
    porcentajeAsistencia: progresoInscripcion(i.estado, c.sesiones, i.asistencias).porcentajeAsistencia,
  };
}

router.get('/verificar/:codigo', async (req, res) => {
  const datos = await buscarPorCodigo(req.params.codigo);
  if (!datos) return res.status(404).json({ valido: false, error: 'No existe un certificado con ese código.' });
  res.json({ valido: true, ...datos });
});

router.get('/:codigo/pdf', async (req, res) => {
  const datos = await buscarPorCodigo(req.params.codigo);
  if (!datos) return res.status(404).json({ error: 'No existe un certificado con ese código.' });

  const doc = await generarCertificadoPdf({
    ...datos,
    desde: new Date(datos.desde),
    hasta: new Date(datos.hasta),
    emitidoEn: new Date(datos.emitidoEn),
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="certificado-${datos.codigo}.pdf"`);
  doc.pipe(res);
});

export default router;
