// Pruebas de integración de la API. Requiere base de datos y API encendidas, y el seed cargado.
// Ejecutar con: npm run probar   (crea datos temporales y los borra al terminar)
import { PrismaClient } from '@prisma/client';
import { borrarFoto } from '../src/lib/fotosPerfil.js';

const BASE = process.env.API_URL ?? 'http://localhost:3000/api';
const CLAVE = 'Demo12345!';
const prisma = new PrismaClient();
let ok = 0;
let fallos = 0;

async function req(metodo, ruta, cuerpo, token) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { ...(cuerpo && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  return { status: r.status, datos: await r.json().catch(() => ({})) };
}

function verificar(descripcion, condicion, detalle = '') {
  if (condicion) { ok++; console.log(`  ✓ ${descripcion}`); }
  else { fallos++; console.log(`  ✗ ${descripcion} ${detalle}`); }
}

const entrar = async (email, rol) => (await req('POST', '/auth/login', { email, password: CLAVE, rol })).datos.token;
const manana = (dias, hora = 18, horas = 3) => {
  const i = new Date(); i.setDate(i.getDate() + dias); i.setHours(hora, 0, 0, 0);
  return { inicio: i.toISOString(), fin: new Date(i.getTime() + horas * 3_600_000).toISOString() };
};
const curso = (extra = {}) => ({
  nombre: 'Curso de prueba automática', descripcion: 'Descripción de prueba para validar la API.',
  categoria: 'Prueba', tema: 'Testing', nivel: 'BASICO', direccion: 'Calle de Prueba 123, Cusco',
  latitud: -13.52, longitud: -71.97, capacidadMaxima: 1, precio: 50, sesiones: [manana(20)], ...extra,
});

const creadas = [];
try {
  console.log('Autenticación');
  const emailNuevo = `prueba.${Date.now()}@test.local`;
  const base = { email: emailNuevo, nombres: 'Prueba', apellidos: 'Auto', rol: 'PARTICIPANTE' };
  let r = await req('POST', '/auth/registro', { ...base, password: 'corta' });
  verificar('rechaza contraseña débil', r.status === 400);
  r = await req('POST', '/auth/registro', { ...base, password: 'Sinsimbolo1' });
  verificar('exige símbolo en la contraseña', r.status === 400 && /símbolo/.test(r.datos.error));
  r = await req('POST', '/auth/registro', { ...base, rol: 'ADMINISTRADOR', password: 'Clave123!' });
  verificar('no permite registrarse como administrador', r.status === 400);
  r = await req('POST', '/auth/registro', { ...base, password: 'Clave123!' });
  verificar('registro válido (sin token)', r.status === 201 && !r.datos.token);
  r = await req('POST', '/auth/login', { email: emailNuevo, password: 'Clave123!', rol: 'CAPACITADOR' });
  verificar('login con rol equivocado → 403', r.status === 403);
  r = await req('POST', '/auth/login', { email: emailNuevo, password: 'Clave123!', rol: 'PARTICIPANTE' });
  verificar('login con rol correcto', r.status === 200 && r.datos.token);

  const cap = await entrar('capacitador@demo.capacita', 'CAPACITADOR');
  const p1 = await entrar('participante@demo.capacita', 'PARTICIPANTE');
  const p2 = await entrar('participante2@demo.capacita', 'PARTICIPANTE');
  const otroCap = await entrar('lucia.paredes@demo.capacita', 'CAPACITADOR');

  console.log('Bloque 1: gestión de capacitaciones');
  r = await req('POST', '/mis-capacitaciones', curso(), p1);
  verificar('un estudiante no puede crear capacitaciones (403)', r.status === 403);
  r = await req('POST', '/mis-capacitaciones', curso({ capacidadMaxima: 0 }), cap);
  verificar('valida capacidad mínima', r.status === 400);
  r = await req('POST', '/mis-capacitaciones', curso({ sesiones: [{ inicio: manana(5).fin, fin: manana(5).inicio }] }), cap);
  verificar('valida que el fin sea posterior al inicio', r.status === 400);
  r = await req('POST', '/mis-capacitaciones', curso(), cap);
  const id = r.datos.capacitacion?.id;
  creadas.push(id);
  verificar('crea capacitación como borrador', r.status === 201 && r.datos.capacitacion.estado === 'BORRADOR');
  r = await req('GET', `/capacitaciones/${id}`);
  verificar('un borrador no aparece en el catálogo público', r.status === 404);
  r = await req('GET', `/mis-capacitaciones/${id}`, null, otroCap);
  verificar('otro capacitador no ve la capacitación ajena', r.status === 404);
  r = await req('PUT', `/mis-capacitaciones/${id}`, curso({ nombre: 'Curso editado' }), otroCap);
  verificar('otro capacitador no puede editarla', r.status === 404);
  r = await req('PUT', `/mis-capacitaciones/${id}`, curso({ nombre: 'Curso editado' }), cap);
  verificar('el dueño puede editarla', r.status === 200 && r.datos.capacitacion.nombre === 'Curso editado');
  r = await req('POST', '/mis-capacitaciones', curso({ sesiones: [] }), cap);
  const sinFechas = r.datos.capacitacion?.id;
  creadas.push(sinFechas);
  r = await req('POST', `/mis-capacitaciones/${sinFechas}/estado`, { estado: 'PUBLICADA' }, cap);
  verificar('no publica sin fechas y horarios (409)', r.status === 409);
  r = await req('POST', `/mis-capacitaciones/${id}/estado`, { estado: 'PUBLICADA' }, cap);
  verificar('publica la capacitación', r.status === 200 && r.datos.capacitacion.estado === 'PUBLICADA');

  console.log('Bloque 2: catálogo, filtros y detalle');
  r = await req('GET', '/capacitaciones?categoria=Prueba');
  verificar('filtra por categoría', r.datos.capacitaciones?.length === 1 && r.datos.capacitaciones[0].id === id);
  r = await req('GET', '/capacitaciones?nivel=AVANZADO');
  verificar('filtra por nivel', r.datos.capacitaciones.length >= 1 && r.datos.capacitaciones.every((c) => c.nivel === 'AVANZADO'));
  r = await req('GET', '/capacitaciones?precioMax=0');
  verificar('filtra por precio máximo (gratuitas)', r.datos.capacitaciones.length >= 1 && r.datos.capacitaciones.every((c) => c.precio === 0));
  r = await req('GET', '/capacitaciones?q=python');
  verificar('busca por texto', r.datos.capacitaciones.some((c) => /Python/.test(c.nombre)));
  r = await req('GET', '/capacitaciones/filtros');
  verificar('lista categorías y temas', r.datos.categorias.includes('Prueba') && r.datos.temas.includes('Testing'));
  r = await req('GET', `/capacitaciones/${id}`);
  const det = r.datos.capacitacion;
  verificar('detalle con cupos, duración y ubicación', det.cuposDisponibles === 1 && det.duracionHoras === 3 && det.latitud === -13.52);

  console.log('Bloque 3: inscripción, pago simulado y cancelación');
  r = await req('POST', '/inscripciones', { capacitacionId: id });
  verificar('inscribirse exige sesión (401)', r.status === 401);
  r = await req('POST', '/inscripciones', { capacitacionId: id }, cap);
  verificar('un capacitador no puede inscribirse (403)', r.status === 403);
  // Dos personas piden el último cupo al mismo tiempo: solo una debe lograrlo.
  const [a, b] = await Promise.all([
    req('POST', '/inscripciones', { capacitacionId: id }, p1),
    req('POST', '/inscripciones', { capacitacionId: id }, p2),
  ]);
  const estados = [a.status, b.status].sort();
  verificar('carrera por el último cupo: una inscripción y un rechazo', estados[0] === 201 && estados[1] === 409, `(${estados})`);
  const ganador = a.status === 201 ? { token: p1, insc: a.datos.inscripcion } : { token: p2, insc: b.datos.inscripcion };
  verificar('inscripción de pago queda PENDIENTE', ganador.insc.estado === 'PENDIENTE');
  r = await req('GET', `/capacitaciones/${id}`);
  verificar('el cupo pendiente se descuenta', r.datos.capacitacion.cuposDisponibles === 0);
  r = await req('POST', '/inscripciones', { capacitacionId: id }, ganador.token);
  verificar('no permite inscribirse dos veces (409)', r.status === 409);
  r = await req('POST', `/inscripciones/${ganador.insc.id}/pago`, { metodo: 'BITCOIN' }, ganador.token);
  verificar('valida el método de pago', r.status === 400);
  const perdedor = ganador.token === p1 ? p2 : p1;
  r = await req('POST', `/inscripciones/${ganador.insc.id}/pago`, { metodo: 'YAPE' }, perdedor);
  verificar('no se puede pagar la inscripción de otra persona (404)', r.status === 404);
  r = await req('POST', `/inscripciones/${ganador.insc.id}/pago`, { metodo: 'YAPE' }, ganador.token);
  verificar('pago simulado confirma la inscripción', r.status === 200 && r.datos.inscripcion.estado === 'CONFIRMADA'
    && r.datos.inscripcion.pago.estado === 'COMPLETADO' && /^SIM-/.test(r.datos.inscripcion.pago.referencia));
  r = await req('POST', `/inscripciones/${ganador.insc.id}/pago`, { metodo: 'YAPE' }, ganador.token);
  verificar('no se paga dos veces (409)', r.status === 409);
  r = await req('PUT', `/mis-capacitaciones/${id}`, curso({ capacidadMaxima: 1, nombre: 'x'.repeat(5) }), cap);
  verificar('capacidad igual a inscritos es válida', r.status === 200);
  r = await req('GET', '/inscripciones', null, ganador.token);
  verificar('lista mis inscripciones', r.datos.inscripciones.length >= 1);
  r = await req('POST', `/inscripciones/${ganador.insc.id}/cancelar`, null, ganador.token);
  verificar('cancelar reembolsa el pago (simulado)', r.status === 200 && r.datos.inscripcion.estado === 'CANCELADA'
    && r.datos.inscripcion.pago.estado === 'REEMBOLSADO');
  r = await req('GET', `/capacitaciones/${id}`);
  verificar('el cupo se libera al cancelar', r.datos.capacitacion.cuposDisponibles === 1);
  r = await req('POST', '/inscripciones', { capacitacionId: id }, ganador.token);
  verificar('puede volver a inscribirse tras cancelar', r.status === 201);
  r = await req('POST', `/mis-capacitaciones/${id}/estado`, { estado: 'OCULTA' }, cap);
  verificar('el capacitador oculta la capacitación', r.status === 200 && r.datos.capacitacion.estado === 'OCULTA');
  r = await req('POST', '/inscripciones', { capacitacionId: id }, perdedor);
  verificar('una capacitación oculta no admite inscripciones (404)', r.status === 404);
  r = await req('POST', `/mis-capacitaciones/${id}/estado`, { estado: 'PUBLICADA' }, cap);
  verificar('se puede republicar', r.status === 200 && r.datos.capacitacion.estado === 'PUBLICADA');
  r = await req('PUT', `/mis-capacitaciones/${id}`, curso({ capacidadMaxima: 1 }), cap);
  r = await req('PUT', `/mis-capacitaciones/${id}`, curso({ capacidadMaxima: 1, sesiones: [manana(20)] }), cap);
  verificar('mantiene la capacidad con inscritos', r.status === 200);
  // Capacidad menor que los inscritos activos (hay 1): no se puede bajar a 0 (validación) ni por debajo.
  const gratis = await req('POST', '/mis-capacitaciones', curso({ precio: 0, capacidadMaxima: 3, sesiones: [manana(25)] }), cap);
  creadas.push(gratis.datos.capacitacion.id);
  await req('POST', `/mis-capacitaciones/${gratis.datos.capacitacion.id}/estado`, { estado: 'PUBLICADA' }, cap);
  r = await req('POST', '/inscripciones', { capacitacionId: gratis.datos.capacitacion.id }, p1);
  verificar('capacitación gratuita se confirma de inmediato', r.status === 201 && r.datos.inscripcion.estado === 'CONFIRMADA');
  await req('POST', '/inscripciones', { capacitacionId: gratis.datos.capacitacion.id }, p2);
  r = await req('PUT', `/mis-capacitaciones/${gratis.datos.capacitacion.id}`, curso({ precio: 0, capacidadMaxima: 1, sesiones: [manana(25)] }), cap);
  verificar('no baja la capacidad por debajo de los inscritos (409)', r.status === 409);

  console.log('Bloque 4: seguimiento y asistencia');
  const gid = gratis.datos.capacitacion.id;
  const ruta = (extra = '') => `/mis-capacitaciones/${gid}${extra}`;
  r = await req('GET', ruta('/seguimiento'), null, p1);
  verificar('un estudiante no ve el seguimiento (403)', r.status === 403);
  r = await req('GET', ruta('/seguimiento'), null, otroCap);
  verificar('otro capacitador no ve el seguimiento ajeno (404)', r.status === 404);
  r = await req('GET', ruta('/seguimiento'), null, cap);
  verificar('lista inscritos y métricas iniciales', r.status === 200 && r.datos.inscritos.length === 2
    && r.datos.metricas.confirmados === 2 && r.datos.metricas.cuposDisponibles === 1
    && r.datos.metricas.sesionesRealizadas === 0 && r.datos.metricas.asistenciaPromedio === null);
  const s1 = r.datos.sesiones[0];
  const idDe = (email) => r.datos.inscritos.find((i) => i.participante.email === email).inscripcionId;
  const insc1 = idDe('participante@demo.capacita');
  const insc2 = idDe('participante2@demo.capacita');

  r = await req('PUT', ruta(`/sesiones/${s1.id}/asistencia`), { registros: [{ inscripcionId: insc1, presente: true }] }, cap);
  verificar('no registra asistencia de una sesión que aún no inicia (409)', r.status === 409);

  // Se reprograma el horario existente a ayer (conservando su id) y se agrega uno futuro.
  r = await req('PUT', ruta(), curso({ precio: 0, capacidadMaxima: 3, sesiones: [{ id: s1.id, ...manana(-1) }, manana(30)] }), cap);
  verificar('reprograma conservando el horario existente', r.status === 200
    && r.datos.capacitacion.sesiones.length === 2 && r.datos.capacitacion.sesiones.some((s) => s.id === s1.id));

  r = await req('PUT', ruta(`/sesiones/${s1.id}/asistencia`), { registros: [] }, cap);
  verificar('rechaza un registro de asistencia vacío (400)', r.status === 400);
  r = await req('PUT', ruta(`/sesiones/${s1.id}/asistencia`), { registros: [{ inscripcionId: insc1, presente: true }] }, otroCap);
  verificar('otro capacitador no registra asistencia ajena (404)', r.status === 404);
  r = await req('PUT', ruta(`/sesiones/${s1.id}/asistencia`), { registros: [{ inscripcionId: ganador.insc.id, presente: true }] }, cap);
  verificar('rechaza inscripciones de otra capacitación o no confirmadas (400)', r.status === 400);
  r = await req('PUT', ruta(`/sesiones/${s1.id}/asistencia`), {
    registros: [{ inscripcionId: insc1, presente: true }, { inscripcionId: insc2, presente: false }],
  }, cap);
  verificar('registra asistencia y calcula métricas', r.status === 200 && r.datos.metricas.sesionesRealizadas === 1
    && r.datos.metricas.asistenciaPromedio === 50 && r.datos.sesiones[0].registrados === 2 && r.datos.sesiones[0].presentes === 1);
  r = await req('PUT', ruta(`/sesiones/${s1.id}/asistencia`), { registros: [{ inscripcionId: insc2, presente: true }] }, cap);
  verificar('corrige una asistencia ya registrada', r.status === 200 && r.datos.metricas.asistenciaPromedio === 100
    && r.datos.inscritos.every((i) => i.porcentajeAsistencia === 100));

  r = await req('PUT', ruta(), curso({ precio: 0, capacidadMaxima: 3, sesiones: [manana(30)] }), cap);
  verificar('no permite quitar un horario con asistencia registrada (409)', r.status === 409);
  r = await req('PUT', ruta(), curso({ precio: 0, capacidadMaxima: 3, sesiones: [{ id: s1.id, ...manana(-1) }] }), cap);
  verificar('sí permite quitar un horario sin asistencia', r.status === 200 && r.datos.capacitacion.sesiones.length === 1);
  r = await req('GET', ruta('/seguimiento'), null, cap);
  verificar('la asistencia se conserva tras editar la capacitación', r.datos.metricas.asistenciaPromedio === 100);
  r = await req('GET', '/inscripciones', null, p1);
  const mia = r.datos.inscripciones.find((i) => i.capacitacion.id === gid);
  verificar('el estudiante ve su propia asistencia', mia?.asistencias.length === 1 && mia.asistencias[0].presente === true);

  console.log('Bloque 5: certificados y valoraciones');
  // La API cierra las inscripciones al iniciar, así que estos cursos (ya iniciados) se crean directo en la base.
  const [u1, u2, dueno] = await Promise.all(
    ['participante@demo.capacita', 'participante2@demo.capacita', 'capacitador@demo.capacita']
      .map((email) => prisma.usuario.findUnique({ where: { email } })),
  );
  const hace = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); d.setHours(18, 0, 0, 0); return { inicio: d, fin: new Date(d.getTime() + 3 * 3_600_000) }; };
  const crearCurso = (nombre, sesionesCurso) => prisma.capacitacion.create({
    data: { organizadorId: dueno.id, nombre, descripcion: 'Curso creado por la prueba automática.', categoria: 'Prueba',
      nivel: 'BASICO', direccion: 'Calle de Prueba 123, Cusco', capacidadMaxima: 5, precio: 0, estado: 'PUBLICADA',
      sesiones: { create: sesionesCurso } },
    include: { sesiones: { orderBy: { inicio: 'asc' } } },
  });
  const inscribir = (usuario, curso, presentes) => prisma.inscripcion.create({
    data: { usuarioId: usuario.id, capacitacionId: curso.id, estado: 'CONFIRMADA',
      asistencias: { create: presentes.map((presente, k) => ({ sesionId: curso.sesiones[k].id, presente })) } },
  });

  const enCurso = await crearCurso('Curso en marcha de prueba', [hace(3), { inicio: new Date(Date.now() + 5 * 86_400_000), fin: new Date(Date.now() + 5 * 86_400_000 + 3 * 3_600_000) }]);
  const terminado = await crearCurso('Curso terminado de prueba', [hace(6), hace(4), hace(2)]);
  creadas.push(enCurso.id, terminado.id);
  const iEnCurso = await inscribir(u1, enCurso, [true]);
  const i1 = await inscribir(u1, terminado, [true, true, true]);   // 100 %
  const i2 = await inscribir(u2, terminado, [true, true, false]);  // 67 %

  r = await req('POST', `/inscripciones/${iEnCurso.id}/certificado`, null, p1);
  verificar('no hay certificado antes de que termine la capacitación (409)', r.status === 409 && /no termina/.test(r.datos.error));
  r = await req('PUT', `/inscripciones/${iEnCurso.id}/valoracion`, { puntuacion: 5 }, p1);
  verificar('no se puede valorar antes de que termine (409)', r.status === 409);
  r = await req('POST', `/inscripciones/${i2.id}/certificado`, null, p2);
  verificar('sin 80 % de asistencia no hay certificado (409)', r.status === 409 && /80 %/.test(r.datos.error) && /67 %/.test(r.datos.error));
  r = await req('POST', `/inscripciones/${i1.id}/certificado`, null, p2);
  verificar('no se puede pedir el certificado de otra persona (404)', r.status === 404);
  r = await req('POST', `/inscripciones/${i1.id}/certificado`, null, cap);
  verificar('un capacitador no obtiene certificados (403)', r.status === 403);

  r = await req('GET', '/inscripciones', null, p1);
  const antes = r.datos.inscripciones.find((i) => i.id === i1.id);
  verificar('el progreso indica que es certificable', antes.progreso.certificable === true && antes.progreso.porcentajeAsistencia === 100 && !antes.certificado);
  r = await req('POST', `/inscripciones/${i1.id}/certificado`, null, p1);
  const codigo = r.datos.inscripcion?.certificado?.codigoVerificacion;
  verificar('emite el certificado con código de verificación', r.status === 201 && /^CAP-[0-9A-F]{10}$/.test(codigo ?? ''));
  r = await req('POST', `/inscripciones/${i1.id}/certificado`, null, p1);
  verificar('pedirlo otra vez devuelve el mismo certificado', r.status === 200 && r.datos.inscripcion.certificado.codigoVerificacion === codigo);

  r = await req('GET', `/certificados/verificar/${codigo.toLowerCase()}`);
  verificar('verificación pública del certificado', r.status === 200 && r.datos.valido === true
    && r.datos.participante === 'Ana Quispe' && r.datos.capacitacion === 'Curso terminado de prueba' && r.datos.horas === 9);
  verificar('la verificación no expone el correo', !JSON.stringify(r.datos).includes('@'));
  r = await req('GET', '/certificados/verificar/CAP-0000000000');
  verificar('un código inexistente no es válido (404)', r.status === 404 && r.datos.valido === false);
  const pdf = await fetch(`${BASE}/certificados/${codigo}/pdf`);
  const bytes = Buffer.from(await pdf.arrayBuffer());
  verificar('descarga el PDF del certificado', pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf'
    && bytes.subarray(0, 5).toString() === '%PDF-' && bytes.length > 2000);

  r = await req('PUT', `/inscripciones/${i1.id}/valoracion`, { puntuacion: 0 }, p1);
  verificar('valida la puntuación mínima (400)', r.status === 400);
  r = await req('PUT', `/inscripciones/${i1.id}/valoracion`, { puntuacion: 6 }, p1);
  verificar('valida la puntuación máxima (400)', r.status === 400);
  r = await req('PUT', `/inscripciones/${i1.id}/valoracion`, { puntuacion: 5, comentario: 'x'.repeat(501) }, p1);
  verificar('limita el comentario a 500 caracteres (400)', r.status === 400);
  r = await req('PUT', `/inscripciones/${i1.id}/valoracion`, { puntuacion: 5, comentario: 'Muy buena' }, p1);
  verificar('registra la valoración', r.status === 200 && r.datos.inscripcion.valoracion.puntuacion === 5);
  r = await req('PUT', `/inscripciones/${i1.id}/valoracion`, { puntuacion: 4, comentario: 'Muy buena' }, p1);
  verificar('la valoración se puede editar', r.status === 200 && r.datos.inscripcion.valoracion.puntuacion === 4);
  r = await req('PUT', `/inscripciones/${i2.id}/valoracion`, { puntuacion: 3 }, p2);
  verificar('quien asistió poco también puede valorar', r.status === 200);

  r = await req('GET', `/capacitaciones/${terminado.id}`);
  verificar('el detalle público muestra promedio y reseñas', r.datos.capacitacion.valoracionPromedio === 3.5
    && r.datos.capacitacion.valoraciones === 2 && r.datos.resenas.length === 2
    && r.datos.resenas.some((x) => x.autor === 'Ana Q.' && x.comentario === 'Muy buena'));
  r = await req('GET', '/capacitaciones?categoria=Prueba');
  const enLista = r.datos.capacitaciones.find((c) => c.id === terminado.id);
  verificar('el catálogo incluye el promedio', enLista?.valoracionPromedio === 3.5 && r.datos.capacitaciones.find((c) => c.id === enCurso.id)?.valoracionPromedio === null);
  r = await req('GET', `/mis-capacitaciones/${terminado.id}/seguimiento`, null, cap);
  verificar('el docente ve valoraciones y certificados emitidos', r.datos.metricas.valoracionPromedio === 3.5
    && r.datos.metricas.certificadosEmitidos === 1 && r.datos.resenas.length === 2
    && r.datos.inscritos.find((i) => i.inscripcionId === i1.id).certificado === codigo);

  console.log('Bloque 6: administración (supervisión y reportes)');
  const admin = await entrar('admin@demo.capacita', 'ADMINISTRADOR');
  const bruto = async (ruta, token) => {
    const resp = await fetch(BASE + ruta, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    // Se leen los bytes: fetch().text() descarta el BOM al decodificar y no se podría comprobar.
    const bytes = Buffer.from(await resp.arrayBuffer());
    return { status: resp.status, tipo: resp.headers.get('content-type') ?? '', texto: bytes.toString('utf8'), bom: bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) };
  };

  r = await req('GET', '/admin/resumen');
  verificar('el panel de administración exige sesión (401)', r.status === 401);
  r = await req('GET', '/admin/resumen', null, p1);
  verificar('un estudiante no accede al panel (403)', r.status === 403);
  r = await req('GET', '/admin/usuarios', null, cap);
  verificar('un capacitador no accede al panel (403)', r.status === 403);

  r = await req('GET', '/admin/resumen', null, admin);
  const rs = r.datos;
  verificar('resumen general', r.status === 200 && rs.usuarios.total >= 7 && rs.usuarios.administradores >= 1
    && rs.usuarios.total === rs.usuarios.participantes + rs.usuarios.capacitadores + rs.usuarios.administradores
    && rs.capacitaciones.total === rs.capacitaciones.publicadas + rs.capacitaciones.borradores + rs.capacitaciones.ocultas
    && rs.inscripciones.total === rs.inscripciones.confirmadas + rs.inscripciones.pendientes + rs.inscripciones.canceladas);
  verificar('el resumen incluye finanzas simuladas, certificados, valoraciones y operaciones recientes',
    typeof rs.finanzas.ingresos === 'number' && rs.certificadosEmitidos >= 1 && rs.valoraciones.total >= 2
    && rs.recientes.length > 0 && rs.recientes.length <= 8);

  r = await req('GET', '/admin/usuarios?rol=CAPACITADOR', null, admin);
  verificar('filtra usuarios por rol', r.status === 200 && r.datos.usuarios.length >= 4 && r.datos.usuarios.every((u) => u.rol === 'CAPACITADOR'));
  verificar('el listado de usuarios no expone contraseñas', !/passwordHash|\$2[aby]\$/.test(JSON.stringify(r.datos)));
  r = await req('GET', '/admin/usuarios?q=jorge', null, admin);
  verificar('busca usuarios por nombre', r.datos.usuarios.some((u) => u.email === 'capacitador@demo.capacita'));
  r = await req('GET', '/admin/usuarios?rol=SUPERUSUARIO', null, admin);
  verificar('rechaza un rol inválido (400)', r.status === 400);

  r = await req('GET', '/admin/capacitaciones?estado=BORRADOR', null, admin);
  verificar('ve también los borradores, que el catálogo no muestra',
    r.datos.capacitaciones.some((c) => c.id === sinFechas && c.fase === 'SIN_FECHAS'));
  r = await req('GET', '/admin/capacitaciones?q=terminado%20de%20prueba', null, admin);
  const fila = r.datos.capacitaciones.find((c) => c.id === terminado.id);
  verificar('resume cada capacitación (fase, inscritos, valoración)', fila?.fase === 'TERMINADA' && fila.inscritos === 2
    && fila.confirmados === 2 && fila.valoracionPromedio === 3.5 && fila.valoraciones === 2 && fila.organizador === 'Jorge Salas');
  r = await req('GET', '/admin/capacitaciones?estado=ARCHIVADA', null, admin);
  verificar('rechaza un estado inválido (400)', r.status === 400);

  r = await req('GET', '/admin/operaciones?q=Curso%20terminado%20de%20prueba', null, admin);
  verificar('lista operaciones con inscripción y pago', r.status === 200 && r.datos.operaciones.length === 2
    && r.datos.operaciones.every((o) => o.capacitacionId === terminado.id && o.estado === 'CONFIRMADA'));
  r = await req('GET', '/admin/operaciones?estado=CANCELADA&desde=2999-01-01', null, admin);
  verificar('filtra operaciones por fecha', r.status === 200 && r.datos.operaciones.length === 0);
  r = await req('GET', '/admin/operaciones?desde=ayer', null, admin);
  verificar('rechaza una fecha inválida (400)', r.status === 400);

  // CSV: una celda que empieza con "=" (dato escrito por un usuario) debe neutralizarse.
  const peligroso = await req('POST', '/mis-capacitaciones', curso({ nombre: '=SUMA(1+1) trampa' }), cap);
  creadas.push(peligroso.datos.capacitacion.id);
  let csv = await bruto('/admin/reportes/capacitaciones.csv?q=trampa', admin);
  verificar('descarga CSV de capacitaciones con BOM y encabezado', csv.status === 200 && /text\/csv/.test(csv.tipo)
    && csv.bom && csv.texto.includes('ID,Capacitación,'));
  verificar('el CSV neutraliza fórmulas (inyección)', csv.texto.includes("'=SUMA(1+1) trampa") && !/(^|,)=SUMA/m.test(csv.texto));
  csv = await bruto('/admin/reportes/operaciones.csv', admin);
  verificar('descarga CSV de operaciones', csv.status === 200 && csv.texto.split('\r\n').length > 2);
  csv = await bruto('/admin/reportes/usuarios.csv', admin);
  verificar('el CSV de usuarios no incluye contraseñas', csv.status === 200 && !/\$2[aby]\$/.test(csv.texto));
  csv = await bruto('/admin/reportes/capacitaciones.csv', p1);
  verificar('el CSV exige rol de administrador (403)', csv.status === 403);
  csv = await bruto('/admin/reportes/secretos.csv', admin);
  verificar('un reporte inexistente da 404', csv.status === 404);

  console.log('Bloque 7: perfil y recuperación de contraseña');
  let tokenCuenta = (await req('POST', '/auth/login', { email: emailNuevo, password: 'Clave123!' })).datos.token;
  r = await req('PUT', '/auth/perfil', { nombres: 'X', apellidos: 'Y' });
  verificar('editar el perfil exige sesión (401)', r.status === 401);
  r = await req('PUT', '/auth/perfil', { nombres: '  Prueba Editada ', apellidos: 'Nuevos Apellidos', email: 'otro@test.local', rol: 'ADMINISTRADOR' }, tokenCuenta);
  verificar('actualiza nombres y apellidos; ignora correo y rol', r.status === 200 && r.datos.usuario.nombres === 'Prueba Editada'
    && r.datos.usuario.apellidos === 'Nuevos Apellidos' && r.datos.usuario.email === emailNuevo && r.datos.usuario.rol === 'PARTICIPANTE');
  r = await req('GET', '/auth/yo', null, tokenCuenta);
  verificar('el cambio de perfil persiste', r.datos.usuario.nombres === 'Prueba Editada');
  r = await req('PUT', '/auth/perfil', { nombres: '   ', apellidos: 'Y' }, tokenCuenta);
  verificar('no acepta nombres vacíos (400)', r.status === 400);

  r = await req('POST', '/auth/cambiar-password', { actual: 'Incorrecta1!', nueva: 'Nueva456#' }, tokenCuenta);
  verificar('rechaza una contraseña actual incorrecta (400)', r.status === 400 && /actual/.test(r.datos.error));
  r = await req('POST', '/auth/cambiar-password', { actual: 'Clave123!', nueva: 'debil' }, tokenCuenta);
  verificar('la contraseña nueva debe cumplir las reglas (400)', r.status === 400);
  r = await req('POST', '/auth/cambiar-password', { actual: 'Clave123!', nueva: 'Clave123!' }, tokenCuenta);
  verificar('la nueva contraseña debe ser distinta (400)', r.status === 400 && /distinta/.test(r.datos.error));
  r = await req('POST', '/auth/cambiar-password', { actual: 'Clave123!', nueva: 'Nueva456#' }, tokenCuenta);
  verificar('cambia la contraseña', r.status === 200);
  r = await req('POST', '/auth/login', { email: emailNuevo, password: 'Clave123!' });
  verificar('la contraseña anterior deja de funcionar (401)', r.status === 401);
  r = await req('POST', '/auth/login', { email: emailNuevo, password: 'Nueva456#' });
  verificar('la contraseña nueva funciona', r.status === 200);

  // Recuperación (HU-04): requiere CORREO_SIMULADO=true (modo de desarrollo) para ver el enlace.
  const tokenDe = (resp) => resp.datos.correoSimulado?.enlace.split('/restablecer/')[1];
  r = await req('POST', '/auth/recuperar', { email: 'no-es-correo' });
  verificar('recuperar valida el formato del correo (400)', r.status === 400);
  const ajeno = await req('POST', '/auth/recuperar', { email: 'nadie.existe@test.local' });
  r = await req('POST', '/auth/recuperar', { email: emailNuevo });
  verificar('no revela si el correo existe (misma respuesta)', ajeno.status === 200 && r.status === 200
    && ajeno.datos.mensaje === r.datos.mensaje && !ajeno.datos.correoSimulado);
  const primero = tokenDe(r);
  verificar('el correo simulado trae un enlace con token largo', typeof primero === 'string' && primero.length >= 40);
  verificar('en la base solo se guarda el hash, no el token', (await prisma.tokenRecuperacion.findFirst({ where: { tokenHash: primero } })) === null);

  r = await req('POST', '/auth/recuperar', { email: emailNuevo });
  const segundo = tokenDe(r);
  r = await req('GET', `/auth/restablecer/${primero}`);
  verificar('un enlace nuevo invalida el anterior (400)', r.status === 400);
  r = await req('GET', `/auth/restablecer/${segundo}`);
  verificar('el enlace vigente es válido', r.status === 200 && r.datos.valido === true);
  r = await req('POST', '/auth/restablecer', { token: segundo, password: 'debil' });
  verificar('restablecer exige una contraseña válida (400)', r.status === 400);
  r = await req('GET', `/auth/restablecer/${segundo}`);
  verificar('un intento fallido no gasta el enlace', r.status === 200);
  r = await req('POST', '/auth/restablecer', { token: 'token-inventado', password: 'Otra789$x' });
  verificar('un token inventado no sirve (400)', r.status === 400);
  r = await req('POST', '/auth/restablecer', { token: segundo, password: 'Otra789$x' });
  verificar('restablece la contraseña', r.status === 200);
  r = await req('POST', '/auth/login', { email: emailNuevo, password: 'Otra789$x' });
  verificar('se puede iniciar sesión con la contraseña restablecida', r.status === 200);
  r = await req('POST', '/auth/login', { email: emailNuevo, password: 'Nueva456#' });
  verificar('la contraseña previa ya no sirve (401)', r.status === 401);
  r = await req('POST', '/auth/restablecer', { token: segundo, password: 'Reuso789$x' });
  verificar('el enlace es de un solo uso (400)', r.status === 400);

  console.log('Portadas de capacitaciones');
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const subir = async (idCurso, cuerpo, tipo, token) => {
    const res = await fetch(`${BASE}/mis-capacitaciones/${idCurso}/portada`, {
      method: 'PUT',
      headers: { ...(tipo && { 'Content-Type': tipo }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: cuerpo,
    });
    return { status: res.status, datos: await res.json().catch(() => ({})) };
  };
  r = await req('POST', '/mis-capacitaciones', curso({ nombre: 'Curso con portada' }), cap);
  const idP = r.datos.capacitacion?.id;
  creadas.push(idP);
  verificar('una capacitación nueva no tiene portada', r.datos.capacitacion?.portadaUrl === null);
  r = await subir(idP, PNG, 'image/png', p1);
  verificar('un estudiante no puede subir portada (403)', r.status === 403);
  r = await subir(idP, PNG, 'image/png', otroCap);
  verificar('otro capacitador no puede subir portada ajena (404)', r.status === 404);
  r = await subir(idP, 'no soy una imagen', 'image/png', cap);
  verificar('rechaza un archivo que dice ser PNG pero no lo es (400)', r.status === 400);
  r = await subir(idP, PNG, 'image/gif', cap);
  verificar('rechaza un tipo de imagen no permitido (400)', r.status === 400);
  r = await subir(idP, Buffer.concat([PNG.subarray(0, 8), Buffer.alloc(2 * 1024 * 1024)]), 'image/png', cap);
  verificar('rechaza imágenes de más de 2 MB (413)', r.status === 413 && /2 MB/.test(r.datos.error));
  r = await subir(idP, PNG, 'image/png', cap);
  const url1 = r.datos.capacitacion?.portadaUrl;
  verificar('sube una portada válida', r.status === 200 && /^\/api\/portadas\/\d+-[0-9a-f]+\.png$/.test(url1 ?? ''));
  const origen = new URL(BASE).origin;
  let img = await fetch(origen + url1);
  verificar('la imagen se sirve con su tipo (image/png)', img.status === 200 && img.headers.get('content-type') === 'image/png');
  r = await req('PUT', `/mis-capacitaciones/${idP}`, curso({ nombre: 'Curso con portada editado' }), cap);
  verificar('editar los datos conserva la portada', r.status === 200 && r.datos.capacitacion.portadaUrl === url1);
  r = await req('POST', `/mis-capacitaciones/${idP}/estado`, { estado: 'PUBLICADA' }, cap);
  r = await req('GET', '/capacitaciones');
  verificar('el catálogo público incluye la portada', r.datos.capacitaciones?.find((x) => x.id === idP)?.portadaUrl === url1);
  r = await req('GET', `/capacitaciones/${idP}`);
  verificar('el detalle público incluye la portada', r.datos.capacitacion?.portadaUrl === url1);
  r = await subir(idP, PNG, 'image/png', cap);
  const url2 = r.datos.capacitacion?.portadaUrl;
  verificar('reemplazar genera un archivo nuevo', r.status === 200 && url2 && url2 !== url1);
  img = await fetch(origen + url1);
  verificar('la imagen anterior se borra al reemplazar (404)', img.status === 404);
  r = await req('DELETE', `/mis-capacitaciones/${idP}/portada`, undefined, cap);
  verificar('quitar la portada', r.status === 200 && r.datos.capacitacion.portadaUrl === null);
  img = await fetch(origen + url2);
  verificar('la imagen quitada se borra del disco (404)', img.status === 404);

  r = await req('POST', '/auth/recuperar', { email: emailNuevo });
  const vencible = tokenDe(r);
  await prisma.tokenRecuperacion.updateMany({ where: { usadoEn: null, usuario: { email: emailNuevo } }, data: { expiraEn: new Date(Date.now() - 1000) } });
  r = await req('POST', '/auth/restablecer', { token: vencible, password: 'Tarde789$x' });
  verificar('un enlace vencido no sirve (400)', r.status === 400 && /venci/.test(r.datos.error));

  console.log('Descubrimiento: ciudad, orden, fechas y paginación');
  const crearPublicada = async (extra) => {
    const rr = await req('POST', '/mis-capacitaciones', curso({ categoria: 'Orden', capacidadMaxima: 10, ...extra }), cap);
    creadas.push(rr.datos.capacitacion.id);
    await req('POST', `/mis-capacitaciones/${rr.datos.capacitacion.id}/estado`, { estado: 'PUBLICADA' }, cap);
    return rr.datos.capacitacion;
  };
  // Se crean de menor a mayor cercanía y precio distinto para distinguir cada orden.
  const cA = await crearPublicada({ nombre: 'Orden A', precio: 10, ciudad: '  CiudadX ', sesiones: [manana(30)] });
  const cB = await crearPublicada({ nombre: 'Orden B', precio: 30, ciudad: 'CiudadX', sesiones: [manana(10)] });
  const cC = await crearPublicada({ nombre: 'Orden C', precio: 20, ciudad: 'CiudadY', sesiones: [manana(50)] });
  const cD = await crearPublicada({ nombre: 'Orden D', precio: 5, sesiones: [manana(70)] });
  const listar = async (qs = '', token) => (await req('GET', `/capacitaciones?categoria=Orden${qs ? `&${qs}` : ''}`, undefined, token)).datos;
  const idsDe = (d) => d.capacitaciones.map((c) => c.id);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  verificar('la ciudad se guarda sin espacios sobrantes', cA.ciudad === 'CiudadX');
  verificar('la ciudad es opcional (queda vacía)', cD.ciudad === null);
  r = await req('PUT', `/mis-capacitaciones/${id}`, curso({ ciudad: 'Lima' }), cap);
  verificar('se puede editar la ciudad', r.status === 200 && r.datos.capacitacion.ciudad === 'Lima');
  r = await req('PUT', `/mis-capacitaciones/${id}`, curso(), cap);
  verificar('al editar sin ciudad, se borra', r.status === 200 && r.datos.capacitacion.ciudad === null);

  r = await req('GET', '/capacitaciones/filtros');
  verificar('los filtros incluyen las ciudades publicadas', r.datos.ciudades.includes('CiudadX') && r.datos.ciudades.includes('CiudadY'));
  verificar('filtra por ciudad sin distinguir mayúsculas', igual(idsDe(await listar('ciudad=ciudadx')), [cB.id, cA.id]));
  verificar('la búsqueda de texto también mira la ciudad', igual(idsDe(await listar('q=CiudadY')), [cC.id]));

  verificar('orden "próximas": las que empiezan antes, primero', igual(idsDe(await listar('orden=proximas')), [cB.id, cA.id, cC.id, cD.id]));
  verificar('el orden por defecto es "próximas"', igual(idsDe(await listar()), [cB.id, cA.id, cC.id, cD.id]));
  verificar('orden inválido usa el de por defecto', igual(idsDe(await listar('orden=inventado')), [cB.id, cA.id, cC.id, cD.id]));
  verificar('orden "recientes"', igual(idsDe(await listar('orden=recientes')), [cD.id, cC.id, cB.id, cA.id]));
  verificar('orden por menor precio', igual(idsDe(await listar('orden=precio_asc')), [cD.id, cA.id, cC.id, cB.id]));
  verificar('orden por mayor precio', igual(idsDe(await listar('orden=precio_desc')), [cB.id, cC.id, cA.id, cD.id]));
  const valoradas = (await req('GET', '/capacitaciones?orden=valoradas')).datos.capacitaciones;
  verificar('orden "mejor valoradas": primero la de mayor promedio',
    valoradas[0].valoraciones > 0 && valoradas.every((c) => (c.valoracionPromedio ?? -1) <= valoradas[0].valoracionPromedio));
  const todas = (await req('GET', '/capacitaciones?limite=48')).datos.capacitaciones;
  const posExcel = todas.findIndex((c) => c.nombre === 'Excel Aplicado a Reportes');
  const futuras = todas.findIndex((c) => c.id === cD.id);
  verificar('"próximas" deja al final lo que ya empezó o terminó', posExcel === -1 || posExcel > futuras);

  const dentroDe = (dias) => manana(dias).inicio;
  verificar('filtra "desde" una fecha', igual(idsDe(await listar(`desde=${encodeURIComponent(dentroDe(40))}`)), [cC.id, cD.id]));
  verificar('filtra "hasta" una fecha', igual(idsDe(await listar(`hasta=${encodeURIComponent(dentroDe(15))}`)), [cB.id]));
  verificar('filtra por rango (desde y hasta)',
    igual(idsDe(await listar(`desde=${encodeURIComponent(dentroDe(5))}&hasta=${encodeURIComponent(dentroDe(35))}`)), [cB.id, cA.id]));
  const diaB = cB.sesiones[0].inicio.slice(0, 10);
  const diaAntes = new Date(Date.parse(`${diaB}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  verificar('"hasta" con solo la fecha incluye todo ese día', igual(idsDe(await listar(`hasta=${diaB}`)), [cB.id]));
  verificar('"hasta" el día anterior la excluye', idsDe(await listar(`hasta=${diaAntes}`)).length === 0);
  verificar('una fecha inválida se ignora', idsDe(await listar('desde=basura&hasta=tampoco')).length === 4);

  const p1pag = await listar('limite=2&pagina=1');
  const p2pag = await listar('limite=2&pagina=2');
  const p3pag = await listar('limite=2&pagina=3');
  verificar('pagina: primera página con total y "hayMas"', p1pag.capacitaciones.length === 2 && p1pag.total === 4 && p1pag.pagina === 1 && p1pag.limite === 2 && p1pag.hayMas === true);
  verificar('pagina: última página sin "hayMas"', p2pag.capacitaciones.length === 2 && p2pag.hayMas === false);
  verificar('pagina: las páginas no repiten cursos', new Set([...idsDe(p1pag), ...idsDe(p2pag)]).size === 4);
  verificar('pagina: una página vacía no falla', p3pag.capacitaciones.length === 0 && p3pag.hayMas === false && p3pag.total === 4);
  verificar('el límite se acota a 48', (await listar('limite=1000')).limite === 48);
  verificar('página y límite inválidos usan los valores por defecto', (await listar('pagina=0&limite=abc')).pagina === 1 && (await listar('limite=abc')).limite === 12);

  console.log('Favoritos');
  r = await req('PUT', `/favoritos/${cA.id}`);
  verificar('guardar exige sesión (401)', r.status === 401);
  r = await req('PUT', `/favoritos/${cA.id}`, undefined, cap);
  verificar('un docente no guarda favoritos (403)', r.status === 403);
  r = await req('PUT', '/favoritos/abc', undefined, p1);
  verificar('un identificador inválido da 400', r.status === 400);
  r = await req('PUT', '/favoritos/999999', undefined, p1);
  verificar('una capacitación inexistente da 404', r.status === 404);
  r = await req('PUT', `/favoritos/${sinFechas}`, undefined, p1);
  verificar('un borrador no se puede guardar (404)', r.status === 404);
  r = await req('PUT', `/favoritos/${cA.id}`, undefined, p1);
  verificar('guarda una capacitación', r.status === 200 && r.datos.favorito === true);
  r = await req('PUT', `/favoritos/${cA.id}`, undefined, p1);
  verificar('guardar de nuevo no da error (idempotente)', r.status === 200 && r.datos.favorito === true);
  r = await req('GET', '/favoritos', undefined, p1);
  verificar('la lista incluye lo guardado, marcado como favorito', r.datos.capacitaciones.some((c) => c.id === cA.id && c.favorito === true));
  r = await req('GET', '/favoritos');
  verificar('la lista exige sesión (401)', r.status === 401);
  r = await req('GET', '/favoritos', undefined, p2);
  verificar('cada estudiante ve solo los suyos', !r.datos.capacitaciones.some((c) => c.id === cA.id));
  const marca = (d, idc) => d.capacitaciones.find((c) => c.id === idc)?.favorito;
  const conSesion = await listar('', p1);
  verificar('el catálogo marca los favoritos de quien consulta', marca(conSesion, cA.id) === true && marca(conSesion, cB.id) === false);
  verificar('un visitante ve todo sin marcar', marca(await listar(), cA.id) === false);
  verificar('otro estudiante no ve la marca', marca(await listar('', p2), cA.id) === false);
  r = await req('GET', `/capacitaciones/${cA.id}`, undefined, p1);
  verificar('el detalle indica si es favorita', r.datos.capacitacion.favorito === true);
  r = await req('GET', `/capacitaciones/${cA.id}`);
  verificar('el detalle de un visitante no la marca', r.datos.capacitacion.favorito === false);
  await req('POST', `/mis-capacitaciones/${cA.id}/estado`, { estado: 'OCULTA' }, cap);
  r = await req('GET', '/favoritos', undefined, p1);
  verificar('si se oculta el curso, deja de aparecer en la lista', !r.datos.capacitaciones.some((c) => c.id === cA.id));
  await req('POST', `/mis-capacitaciones/${cA.id}/estado`, { estado: 'PUBLICADA' }, cap);
  r = await req('GET', '/favoritos', undefined, p1);
  verificar('si se republica, vuelve a aparecer', r.datos.capacitaciones.some((c) => c.id === cA.id));
  r = await req('DELETE', `/favoritos/${cA.id}`, undefined, p1);
  verificar('quita de guardados', r.status === 200 && r.datos.favorito === false);
  r = await req('DELETE', `/favoritos/${cA.id}`, undefined, p1);
  verificar('quitar de nuevo no da error (idempotente)', r.status === 200);
  r = await req('GET', '/favoritos', undefined, p1);
  verificar('ya no está en la lista', !r.datos.capacitaciones.some((c) => c.id === cA.id));
  await req('PUT', `/favoritos/${cB.id}`, undefined, p1);
  await prisma.capacitacion.delete({ where: { id: cB.id } });
  creadas.splice(creadas.indexOf(cB.id), 1);
  r = await req('GET', '/favoritos', undefined, p1);
  verificar('si se borra el curso, el favorito desaparece sin error', r.status === 200 && !r.datos.capacitaciones.some((c) => c.id === cB.id));

  console.log('Calendario (.ics)');
  const ics = async (idCurso) => {
    const res = await fetch(`${BASE}/capacitaciones/${idCurso}/calendario.ics`);
    return { status: res.status, tipo: res.headers.get('content-type') ?? '', disp: res.headers.get('content-disposition') ?? '', texto: await res.text() };
  };
  const unico = (texto) => texto.replace(/\r\n /g, ''); // deshace el plegado de líneas
  const k1 = await ics(cA.id);
  verificar('entrega un archivo de calendario descargable', k1.status === 200 && /^text\/calendar/.test(k1.tipo) && /attachment; filename="capacita-orden-a\.ics"/.test(k1.disp));
  verificar('tiene estructura iCalendar con saltos CRLF', k1.texto.startsWith('BEGIN:VCALENDAR\r\n') && k1.texto.endsWith('END:VCALENDAR\r\n') && k1.texto.includes('VERSION:2.0'));
  verificar('una sesión = un evento con horas en UTC', (k1.texto.match(/BEGIN:VEVENT/g) ?? []).length === 1 && /DTSTART:\d{8}T\d{6}Z/.test(k1.texto) && /DTEND:\d{8}T\d{6}Z/.test(k1.texto));
  verificar('incluye lugar, enlace al curso y coordenadas', k1.texto.includes('LOCATION:Calle de Prueba 123\\, Cusco') && k1.texto.includes(`/capacitaciones/${cA.id}`) && k1.texto.includes('GEO:-13.52;-71.97'));
  r = await ics('abc');
  verificar('identificador inválido (400)', r.status === 400);
  r = await ics(999999);
  verificar('capacitación inexistente (404)', r.status === 404);
  r = await ics(sinFechas);
  verificar('un borrador no tiene calendario público (404)', r.status === 404);

  const nombreLargo = 'Taller; de, prueba \\ con un nombre bastante largo para obligar el plegado de líneas del calendario';
  const cE = await crearPublicada({ nombre: nombreLargo, categoria: 'Calendario', sesiones: [manana(80), manana(82)] });
  const k2 = await ics(cE.id);
  verificar('dos sesiones = dos eventos numerados', (k2.texto.match(/BEGIN:VEVENT/g) ?? []).length === 2 && unico(k2.texto).includes('(sesión 1 de 2)') && unico(k2.texto).includes('(sesión 2 de 2)'));
  verificar('escapa ; , y \\ en el texto', unico(k2.texto).includes('SUMMARY:Taller\\; de\\, prueba \\\\ con un nombre'));
  verificar('ninguna línea pasa de 75 bytes', k2.texto.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  verificar('el nombre del archivo es ASCII seguro', /filename="capacita-[a-z0-9-]+\.ics"/.test(k2.disp));

  const cF = await crearPublicada({ nombre: 'Curso a medias', categoria: 'Calendario', sesiones: [manana(-2), manana(3)] });
  const k3 = await ics(cF.id);
  verificar('solo incluye las sesiones que aún no terminaron', (k3.texto.match(/BEGIN:VEVENT/g) ?? []).length === 1 && unico(k3.texto).includes('(sesión 2 de 2)'));

  const duenio = await prisma.usuario.findUnique({ where: { email: 'capacitador@demo.capacita' } });
  const fechasPasadas = manana(-9);
  const cursoTerminadoCal = await prisma.capacitacion.create({
    data: {
      organizadorId: duenio.id, nombre: 'Curso ya terminado (calendario)', descripcion: 'Descripción de prueba del calendario.',
      categoria: 'Calendario', nivel: 'BASICO', direccion: 'Calle de Prueba 456', capacidadMaxima: 5, precio: 0, estado: 'PUBLICADA',
      sesiones: { create: [{ inicio: fechasPasadas.inicio, fin: fechasPasadas.fin }] },
    },
  });
  creadas.push(cursoTerminadoCal.id);
  r = await ics(cursoTerminadoCal.id);
  verificar('un curso ya terminado no ofrece calendario (404)', r.status === 404 && /sesiones por venir/.test(JSON.parse(r.texto).error));

  console.log('Confianza: perfil público del capacitador');
  const emailOrg = `organizador.${Date.now()}@test.local`;
  await req('POST', '/auth/registro', { email: emailOrg, nombres: 'Marta', apellidos: 'Prueba', rol: 'CAPACITADOR', password: 'Clave123!' });
  const sesionOrg = (await req('POST', '/auth/login', { email: emailOrg, password: 'Clave123!', rol: 'CAPACITADOR' })).datos;
  const tokOrg = sesionOrg.token;
  const idOrg = sesionOrg.usuario.id;
  const usuarioP1 = await prisma.usuario.findUnique({ where: { email: 'participante@demo.capacita' } });
  const usuarioP2 = await prisma.usuario.findUnique({ where: { email: 'participante2@demo.capacita' } });

  r = await req('GET', '/organizadores/yo');
  verificar('editar el perfil exige sesión (401)', r.status === 401);
  r = await req('GET', '/organizadores/yo', undefined, p1);
  verificar('un estudiante no tiene perfil público que editar (403)', r.status === 403);
  r = await req('GET', '/organizadores/yo', undefined, tokOrg);
  verificar('el perfil nuevo es de persona, sin foto ni presentación',
    r.status === 200 && r.datos.perfil.tipoOrganizador === 'PERSONA' && r.datos.perfil.fotoUrl === null && r.datos.perfil.biografia === null && r.datos.perfil.nombreVisible === 'Marta Prueba');
  r = await req('PUT', '/organizadores/yo', { tipoOrganizador: 'PERSONA' }, p1);
  verificar('un estudiante no puede editar el perfil (403)', r.status === 403);
  r = await req('PUT', '/organizadores/yo', { tipoOrganizador: 'INSTITUCION' }, tokOrg);
  verificar('una institución necesita nombre (400)', r.status === 400 && /nombre de la institución/.test(r.datos.error));
  r = await req('PUT', '/organizadores/yo', { tipoOrganizador: 'EMPRESA' }, tokOrg);
  verificar('rechaza un tipo desconocido (400)', r.status === 400);
  r = await req('PUT', '/organizadores/yo', { tipoOrganizador: 'PERSONA', biografia: 'x'.repeat(601) }, tokOrg);
  verificar('la presentación no pasa de 600 caracteres (400)', r.status === 400);
  r = await req('PUT', '/organizadores/yo', { tipoOrganizador: 'INSTITUCION', nombreOrganizacion: '  Centro de Prueba  ', biografia: '  Somos un centro de prueba.  ' }, tokOrg);
  verificar('guarda el perfil de institución sin espacios sobrantes',
    r.status === 200 && r.datos.perfil.nombreOrganizacion === 'Centro de Prueba' && r.datos.perfil.biografia === 'Somos un centro de prueba.' && r.datos.perfil.nombreVisible === 'Centro de Prueba');

  r = await req('GET', `/organizadores/${idOrg}`);
  verificar('el perfil público no necesita sesión y no expone el correo',
    r.status === 200 && r.datos.organizador.nombre === 'Centro de Prueba' && r.datos.organizador.tipo === 'INSTITUCION' && !JSON.stringify(r.datos).includes(emailOrg));
  verificar('un perfil nuevo no tiene cursos ni valoraciones',
    r.datos.organizador.metricas.cursosPublicados === 0 && r.datos.organizador.metricas.valoracionPromedio === null && r.datos.capacitaciones.length === 0 && r.datos.resenas.length === 0);
  r = await req('GET', `/organizadores/${usuarioP1.id}`);
  verificar('un estudiante no tiene perfil público (404)', r.status === 404);
  r = await req('GET', '/organizadores/999999');
  verificar('un perfil inexistente da 404', r.status === 404);
  r = await req('GET', '/organizadores/abc');
  verificar('un identificador inválido da 400', r.status === 400);

  const crearCon = async (token, extra) => {
    const rr = await req('POST', '/mis-capacitaciones', curso({ categoria: 'Confianza', capacidadMaxima: 10, ...extra }), token);
    creadas.push(rr.datos.capacitacion.id);
    await req('POST', `/mis-capacitaciones/${rr.datos.capacitacion.id}/estado`, { estado: 'PUBLICADA' }, token);
    return rr.datos.capacitacion;
  };
  const cursoOrg = await crearCon(tokOrg, { nombre: 'Curso de la institución' });
  const borradorOrg = await req('POST', '/mis-capacitaciones', curso({ categoria: 'Confianza', nombre: 'Borrador sin publicar' }), tokOrg);
  creadas.push(borradorOrg.datos.capacitacion.id);

  r = await req('GET', '/capacitaciones?categoria=Confianza');
  const delCatalogo = r.datos.capacitaciones.find((c) => c.id === cursoOrg.id);
  verificar('el catálogo muestra el nombre de la institución, su tipo y su id',
    delCatalogo?.organizador === 'Centro de Prueba' && delCatalogo.organizadorTipo === 'INSTITUCION' && delCatalogo.organizadorId === idOrg);
  r = await req('GET', `/capacitaciones/${cursoOrg.id}`);
  verificar('el detalle también muestra la institución', r.datos.capacitacion.organizador === 'Centro de Prueba' && r.datos.capacitacion.organizadorTipo === 'INSTITUCION');
  r = await req('GET', '/capacitaciones?q=Centro%20de%20Prueba');
  verificar('se puede buscar por el nombre de la institución', r.datos.capacitaciones.some((c) => c.id === cursoOrg.id));

  r = await req('POST', '/inscripciones', { capacitacionId: cursoOrg.id }, p1);
  const inscP1 = r.datos.inscripcion;
  await req('POST', `/inscripciones/${inscP1.id}/pago`, { metodo: 'YAPE' }, p1);
  await req('POST', '/inscripciones', { capacitacionId: cursoOrg.id }, p2);
  verificar('la inscripción del estudiante muestra el nombre de la institución', (await req('GET', '/inscripciones', undefined, p1)).datos.inscripciones.some((i) => i.capacitacion.organizador === 'Centro de Prueba'));
  r = await req('GET', `/organizadores/${idOrg}`);
  verificar('solo cuentan los cursos publicados (no el borrador)', r.datos.organizador.metricas.cursosPublicados === 1 && r.datos.capacitaciones.length === 1 && r.datos.capacitaciones[0].id === cursoOrg.id);
  verificar('solo cuentan los estudiantes con inscripción confirmada', r.datos.organizador.metricas.estudiantes === 1);

  // Un curso terminado con dos valoraciones, creado directo en la base.
  const pasadas = [manana(-12), manana(-10)];
  const cursoDictado = await prisma.capacitacion.create({
    data: {
      organizadorId: idOrg, nombre: 'Curso ya dictado', descripcion: 'Curso terminado para probar la reputación.', categoria: 'Confianza',
      nivel: 'BASICO', direccion: 'Calle de Prueba 789', capacidadMaxima: 5, precio: 0, estado: 'PUBLICADA',
      sesiones: { create: pasadas.map((x) => ({ inicio: x.inicio, fin: x.fin })) },
    },
  });
  creadas.push(cursoDictado.id);
  await prisma.inscripcion.create({ data: { usuarioId: usuarioP1.id, capacitacionId: cursoDictado.id, estado: 'CONFIRMADA', valoracion: { create: { puntuacion: 4, comentario: 'Muy útil.' } } } });
  await prisma.inscripcion.create({ data: { usuarioId: usuarioP2.id, capacitacionId: cursoDictado.id, estado: 'CONFIRMADA', valoracion: { create: { puntuacion: 5 } } } });
  r = await req('GET', `/organizadores/${idOrg}`);
  const mt = r.datos.organizador.metricas;
  verificar('cuenta los cursos ya dictados', mt.cursosPublicados === 2 && mt.cursosDictados === 1);
  verificar('promedia las valoraciones de todos sus cursos', mt.valoracionPromedio === 4.5 && mt.valoraciones === 2);
  verificar('cuenta estudiantes distintos entre sus cursos', mt.estudiantes === 2);
  verificar('las reseñas llevan el autor abreviado y el curso, sin apellidos completos',
    r.datos.resenas.length === 2 && r.datos.resenas.every((x) => /^\w+ \w\.$/.test(x.autor) && x.capacitacion.nombre === 'Curso ya dictado') && !JSON.stringify(r.datos.resenas).includes('Condori') && !JSON.stringify(r.datos.resenas).includes('Quispe'));
  verificar('lista primero las capacitaciones por venir', r.datos.capacitaciones[0].id === cursoOrg.id);
  r = await req('GET', `/organizadores/${idOrg}`, undefined, p1);
  verificar('si quien consulta tiene sesión, ve sus favoritos marcados', r.datos.capacitaciones.every((c) => c.favorito === false));

  console.log('Confianza: foto o logo del perfil');
  const subirFoto = async (cuerpo, tipo, token) => {
    const res = await fetch(`${BASE}/organizadores/yo/foto`, {
      method: 'PUT',
      headers: { ...(tipo && { 'Content-Type': tipo }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: cuerpo,
    });
    return { status: res.status, datos: await res.json().catch(() => ({})) };
  };
  r = await subirFoto(PNG, 'image/png');
  verificar('subir foto exige sesión (401)', r.status === 401);
  r = await subirFoto(PNG, 'image/png', p1);
  verificar('un estudiante no sube foto de perfil (403)', r.status === 403);
  r = await subirFoto('no soy una imagen', 'image/png', tokOrg);
  verificar('rechaza un archivo que dice ser PNG pero no lo es (400)', r.status === 400);
  r = await subirFoto(PNG, 'image/gif', tokOrg);
  verificar('rechaza un tipo de imagen no permitido (400)', r.status === 400);
  r = await subirFoto(Buffer.concat([PNG.subarray(0, 8), Buffer.alloc(2 * 1024 * 1024)]), 'image/png', tokOrg);
  verificar('rechaza fotos de más de 2 MB (413)', r.status === 413);
  r = await subirFoto(PNG, 'image/png', tokOrg);
  const urlF1 = r.datos.perfil?.fotoUrl;
  verificar('sube una foto válida', r.status === 200 && /^\/api\/perfiles\/\d+-[0-9a-f]+\.png$/.test(urlF1 ?? ''));
  let imgF = await fetch(origen + urlF1);
  verificar('la foto se sirve con su tipo (image/png)', imgF.status === 200 && imgF.headers.get('content-type') === 'image/png');
  r = await req('GET', `/organizadores/${idOrg}`);
  verificar('el perfil público incluye la foto', r.datos.organizador.fotoUrl === urlF1);
  r = await req('GET', '/capacitaciones?categoria=Confianza');
  verificar('las tarjetas del catálogo incluyen la foto del organizador', r.datos.capacitaciones.find((c) => c.id === cursoOrg.id)?.organizadorFotoUrl === urlF1);
  r = await subirFoto(PNG, 'image/png', tokOrg);
  const urlF2 = r.datos.perfil?.fotoUrl;
  verificar('reemplazar genera un archivo nuevo', r.status === 200 && urlF2 && urlF2 !== urlF1);
  imgF = await fetch(origen + urlF1);
  verificar('la foto anterior se borra al reemplazar (404)', imgF.status === 404);
  r = await req('DELETE', '/organizadores/yo/foto', undefined, tokOrg);
  verificar('quitar la foto', r.status === 200 && r.datos.perfil.fotoUrl === null);
  imgF = await fetch(origen + urlF2);
  verificar('la foto quitada se borra del disco (404)', imgF.status === 404);

  r = await req('PUT', '/organizadores/yo', { tipoOrganizador: 'PERSONA', nombreOrganizacion: 'Debe borrarse' }, tokOrg);
  verificar('al volver a "persona" se limpia el nombre de institución y se usa el personal',
    r.status === 200 && r.datos.perfil.nombreOrganizacion === null && r.datos.perfil.nombreVisible === 'Marta Prueba');
  r = await req('GET', '/capacitaciones?categoria=Confianza');
  const vuelta = r.datos.capacitaciones.find((c) => c.id === cursoOrg.id);
  verificar('el catálogo vuelve a mostrar el nombre de la persona', vuelta?.organizador === 'Marta Prueba' && vuelta.organizadorTipo === 'PERSONA');

  console.log('Confianza: ficha enriquecida del curso');
  const fichaBase = {
    resumen: 'Resumen corto de prueba', requisitos: 'Laptop\nCuenta gratuita', incluye: 'Material\nCertificado',
    invitados: [{ nombre: ' Invitada Uno ', cargo: 'Especialista', descripcion: 'Presentación breve' }, { nombre: 'Invitado Dos' }],
    preguntasFrecuentes: [{ pregunta: '¿Necesito laptop?', respuesta: 'Sí, propia.' }],
    sesiones: [{ ...manana(15), titulo: ' Tema uno ' }, manana(17)],
  };
  const cursoFicha = await crearPublicada({ nombre: 'Curso con ficha', categoria: 'Ficha', ...fichaBase });
  verificar('guarda resumen, requisitos y qué incluye', cursoFicha.resumen === 'Resumen corto de prueba' && cursoFicha.requisitos === 'Laptop\nCuenta gratuita' && cursoFicha.incluye === 'Material\nCertificado');
  verificar('guarda los docentes invitados (sin espacios sobrantes; cargo opcional)',
    cursoFicha.invitados.length === 2 && cursoFicha.invitados[0].nombre === 'Invitada Uno' && cursoFicha.invitados[0].cargo === 'Especialista' && cursoFicha.invitados[1].cargo === null);
  verificar('guarda las preguntas frecuentes', cursoFicha.preguntasFrecuentes.length === 1 && cursoFicha.preguntasFrecuentes[0].pregunta === '¿Necesito laptop?');
  verificar('guarda el tema de cada sesión (opcional)', cursoFicha.sesiones[0].titulo === 'Tema uno' && cursoFicha.sesiones[1].titulo === null);
  r = await req('GET', `/capacitaciones/${cursoFicha.id}`);
  verificar('el detalle público incluye la ficha completa',
    r.datos.capacitacion.resumen === 'Resumen corto de prueba' && r.datos.capacitacion.invitados.length === 2 && r.datos.capacitacion.preguntasFrecuentes.length === 1 && r.datos.capacitacion.sesiones[0].titulo === 'Tema uno');
  r = await req('GET', '/capacitaciones?categoria=Ficha');
  verificar('el catálogo incluye el resumen para la tarjeta', r.datos.capacitaciones[0]?.resumen === 'Resumen corto de prueba');
  r = await req('GET', '/capacitaciones?q=Resumen%20corto%20de%20prueba');
  verificar('el resumen se puede buscar', r.datos.capacitaciones.some((c) => c.id === cursoFicha.id));
  verificar('un curso sin ficha trae listas vacías y resumen nulo', cA.invitados.length === 0 && cA.preguntasFrecuentes.length === 0 && cA.resumen === null);

  const probarFicha = (descripcion, extra, esperado) =>
    req('POST', '/mis-capacitaciones', curso({ categoria: 'Ficha', ...extra }), cap).then((rr) => {
      if (rr.status === 201) creadas.push(rr.datos.capacitacion.id);
      verificar(descripcion, rr.status === 400 && (!esperado || esperado.test(rr.datos.error)), `(${rr.status} ${rr.datos.error ?? ''})`);
    });
  await probarFicha('el resumen no pasa de 140 caracteres (400)', { resumen: 'x'.repeat(141) });
  await probarFicha('los requisitos no pasan de 1000 caracteres (400)', { requisitos: 'x'.repeat(1001) });
  await probarFicha('máximo 6 docentes invitados (400)', { invitados: Array.from({ length: 7 }, (_, k) => ({ nombre: `Docente ${k}` })) }, /hasta 6/);
  await probarFicha('un docente invitado necesita nombre (400)', { invitados: [{ nombre: '', cargo: 'Sin nombre' }] }, /necesita un nombre/);
  await probarFicha('el cargo del invitado no pasa de 80 caracteres (400)', { invitados: [{ nombre: 'Alguien', cargo: 'x'.repeat(81) }] });
  await probarFicha('máximo 10 preguntas frecuentes (400)', { preguntasFrecuentes: Array.from({ length: 11 }, (_, k) => ({ pregunta: `Pregunta ${k}`, respuesta: 'Respuesta' })) }, /hasta 10/);
  await probarFicha('una pregunta frecuente necesita su respuesta (400)', { preguntasFrecuentes: [{ pregunta: '¿Hay respuesta?', respuesta: '' }] }, /respuesta/);
  await probarFicha('el tema de una sesión no pasa de 120 caracteres (400)', { sesiones: [{ ...manana(30), titulo: 'x'.repeat(121) }] });

  const [ses0, ses1] = cursoFicha.sesiones;
  r = await req('PUT', `/mis-capacitaciones/${cursoFicha.id}`, curso({
    ...fichaBase, resumen: 'Resumen editado', invitados: [],
    sesiones: [{ id: ses0.id, inicio: ses0.inicio, fin: ses0.fin, titulo: 'Nuevo tema' }, { id: ses1.id, inicio: ses1.inicio, fin: ses1.fin, titulo: 'Segundo tema' }],
  }), cap);
  verificar('editar conserva las sesiones (mismo id) y actualiza su tema',
    r.status === 200 && r.datos.capacitacion.sesiones[0].id === ses0.id && r.datos.capacitacion.sesiones[0].titulo === 'Nuevo tema' && r.datos.capacitacion.sesiones[1].titulo === 'Segundo tema');
  verificar('editar puede vaciar los invitados y cambiar el resumen', r.datos.capacitacion.invitados.length === 0 && r.datos.capacitacion.resumen === 'Resumen editado');
  const kTema = await ics(cursoFicha.id);
  verificar('el calendario incluye el tema de cada sesión', unico(kTema.texto).includes('Tema: Nuevo tema') && unico(kTema.texto).includes('Tema: Segundo tema'));
  r = await req('PUT', `/mis-capacitaciones/${cursoFicha.id}`, curso({ sesiones: [{ id: ses0.id, inicio: ses0.inicio, fin: ses0.fin }, { id: ses1.id, inicio: ses1.inicio, fin: ses1.fin }] }), cap);
  verificar('sin enviar la ficha, se vacía (el formulario siempre la envía completa)',
    r.status === 200 && r.datos.capacitacion.resumen === null && r.datos.capacitacion.preguntasFrecuentes.length === 0 && r.datos.capacitacion.sesiones[0].titulo === null);
} finally {
  // Limpieza de los datos temporales.
  await prisma.inscripcion.deleteMany({ where: { capacitacionId: { in: creadas.filter(Boolean) } } });
  await prisma.capacitacion.deleteMany({ where: { id: { in: creadas.filter(Boolean) } } });
  const conFoto = await prisma.usuario.findMany({ where: { email: { endsWith: '@test.local' }, foto: { not: null } }, select: { foto: true } });
  for (const { foto } of conFoto) await borrarFoto(foto);
  await prisma.usuario.deleteMany({ where: { email: { endsWith: '@test.local' } } });
  await prisma.$disconnect();
}

console.log(`\n${ok} correctas, ${fallos} con fallos`);
process.exit(fallos ? 1 : 0);
