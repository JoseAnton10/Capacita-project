import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { config } from '../config.js';

const INDIGO = '#4f46e5';
const NOCHE = '#0b1230';
const GRIS = '#5b6482';
const fecha = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });

export const urlVerificacion = (codigo) => `${config.frontendUrl}/verificar/${codigo}`;

// Genera el PDF del certificado (A4 horizontal) con un QR que apunta a la verificación pública.
// Devuelve el documento de pdfkit ya finalizado: se conecta con .pipe(res).
export async function generarCertificadoPdf(d) {
  const qr = await QRCode.toBuffer(urlVerificacion(d.codigo), { margin: 1, width: 240, color: { dark: NOCHE, light: '#ffffff' } });
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: `Certificado ${d.codigo}`, Author: 'Capacita' } });
  const W = doc.page.width;
  const H = doc.page.height;

  doc.rect(24, 24, W - 48, H - 48).lineWidth(3).stroke(INDIGO);
  doc.rect(34, 34, W - 68, H - 68).lineWidth(0.8).stroke('#c7cbe8');

  const centrado = (texto, y, opciones = {}) =>
    doc.text(texto, 70, y, { width: W - 140, align: 'center', ...opciones });

  doc.font('Helvetica-Bold').fontSize(13).fillColor(INDIGO);
  centrado('C A P A C I T A', 64);
  doc.font('Helvetica-Bold').fontSize(36).fillColor(NOCHE);
  centrado('Certificado de participación', 92);

  doc.font('Helvetica').fontSize(14).fillColor(GRIS);
  centrado('Se certifica que', 156);
  doc.font('Helvetica-Bold').fontSize(32).fillColor(INDIGO);
  centrado(d.participante, 182);

  doc.font('Helvetica').fontSize(14).fillColor(GRIS);
  centrado('participó y cumplió la asistencia requerida en la capacitación', 236);
  doc.font('Helvetica-Bold').fontSize(22).fillColor(NOCHE);
  centrado(d.capacitacion, 262, { lineGap: 2 });

  const mismoDia = fecha.format(d.desde) === fecha.format(d.hasta);
  const periodo = mismoDia ? fecha.format(d.desde) : `del ${fecha.format(d.desde)} al ${fecha.format(d.hasta)}`;
  doc.font('Helvetica').fontSize(13).fillColor(GRIS);
  centrado(`Dictada por ${d.organizador} · ${d.horas} horas · ${periodo}`, 322);
  centrado(`Asistencia: ${d.porcentajeAsistencia} %`, 342);

  // Pie: datos del certificado a la izquierda, QR a la derecha.
  doc.font('Helvetica').fontSize(11).fillColor(GRIS);
  doc.text(`Emitido el ${fecha.format(d.emitidoEn)}`, 70, H - 150, { width: 360 });
  doc.font('Helvetica-Bold').fillColor(NOCHE).text(`Código: ${d.codigo}`, 70, H - 132, { width: 360 });
  doc.font('Helvetica').fontSize(9).fillColor(GRIS);
  doc.text(`Verifica su autenticidad en:\n${urlVerificacion(d.codigo)}`, 70, H - 112, { width: 400 });

  doc.image(qr, W - 70 - 96, H - 160, { width: 96, height: 96 });
  doc.fontSize(8).fillColor(GRIS).text('Escanea para verificar', W - 70 - 110, H - 60, { width: 124, align: 'center' });

  doc.fontSize(8).fillColor('#9aa1bd');
  centrado('Proyecto académico — Ingeniería de Software I, UNSAAC 2026-II', H - 50);

  doc.end();
  return doc;
}
