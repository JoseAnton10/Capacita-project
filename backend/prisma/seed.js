// Datos de DEMOSTRACIÓN (ficticios) para desarrollar y probar.
// Ejecutar con: npm run db:seed  (es repetible: reemplaza las capacitaciones demo).
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { borrarPortada } from '../src/lib/portadas.js';
import { aplicarPerfilDemo } from './perfiles-demo.js';
import { asignarPortadaDemo } from './portadas-demo.js';

const prisma = new PrismaClient();
const CLAVE_DEMO = 'Demo12345!';
const passwordHash = await bcrypt.hash(CLAVE_DEMO, 10);

const usuarios = [
  { email: 'participante@demo.capacita', nombres: 'Ana', apellidos: 'Quispe', rol: 'PARTICIPANTE' },
  { email: 'participante2@demo.capacita', nombres: 'Luis', apellidos: 'Condori', rol: 'PARTICIPANTE' },
  { email: 'capacitador@demo.capacita', nombres: 'Jorge', apellidos: 'Salas', rol: 'CAPACITADOR' },
  { email: 'lucia.paredes@demo.capacita', nombres: 'Lucía', apellidos: 'Paredes', rol: 'CAPACITADOR' },
  { email: 'mario.huaman@demo.capacita', nombres: 'Mario', apellidos: 'Huamán', rol: 'CAPACITADOR' },
  { email: 'valeria.rojas@demo.capacita', nombres: 'Valeria', apellidos: 'Rojas', rol: 'CAPACITADOR' },
  { email: 'admin@demo.capacita', nombres: 'Admin', apellidos: 'Demo', rol: 'ADMINISTRADOR' },
];

const porEmail = {};
for (const u of usuarios) {
  porEmail[u.email] = await prisma.usuario.upsert({
    where: { email: u.email },
    update: { passwordHash, nombres: u.nombres, apellidos: u.apellidos, rol: u.rol },
    create: { ...u, passwordHash },
  });
  if (u.rol === 'CAPACITADOR') await aplicarPerfilDemo(prisma, porEmail[u.email]);
}

// n sesiones en días consecutivos (cada 2 días) a partir de "desdeDia", de "horas" horas.
const sesiones = (desdeDia, cantidad, horaInicio, horas) =>
  Array.from({ length: cantidad }, (_, k) => {
    const inicio = new Date();
    inicio.setDate(inicio.getDate() + desdeDia + k * 2);
    inicio.setHours(horaInicio, 0, 0, 0);
    return { inicio, fin: new Date(inicio.getTime() + horas * 3_600_000) };
  });

const CUSCO = { latitud: -13.5170, longitud: -71.9785 };
const cursos = [
  { org: 'capacitador@demo.capacita', nombre: 'Análisis de Datos con Python', categoria: 'Tecnología', tema: 'Programación', nivel: 'AVANZADO',
    descripcion: 'Limpieza, análisis y visualización de datos con pandas y matplotlib sobre casos reales.',
    direccion: 'Av. de la Cultura 733, Cusco', ciudad: 'Cusco', ...CUSCO, capacidadMaxima: 20, precio: 120, ses: sesiones(5, 4, 18, 4) },
  { org: 'lucia.paredes@demo.capacita', nombre: 'Gestión de Proyectos Ágiles', categoria: 'Gestión', tema: 'Proyectos', nivel: 'INTERMEDIO',
    descripcion: 'Scrum y Kanban aplicados: backlog, sprints, tableros y métricas de equipo.',
    direccion: 'Calle Procuradores 50, Cusco', ciudad: 'Cusco', latitud: -13.5167, longitud: -71.9780, capacidadMaxima: 25, precio: 90, ses: sesiones(7, 4, 18, 4) },
  { org: 'mario.huaman@demo.capacita', nombre: 'Ciberseguridad para Equipos', categoria: 'Seguridad', tema: 'Seguridad', nivel: 'INTERMEDIO',
    descripcion: 'Buenas prácticas, phishing, contraseñas y respuesta ante incidentes para equipos de trabajo.',
    direccion: 'Av. Javier Prado Este 1200, San Isidro, Lima', ciudad: 'Lima', latitud: -12.0930, longitud: -77.0230, capacidadMaxima: 2, precio: 60, ses: sesiones(9, 3, 17, 4) },
  { org: 'valeria.rojas@demo.capacita', nombre: 'Diseño UX/UI desde Cero', categoria: 'Diseño', tema: 'UX/UI', nivel: 'BASICO',
    descripcion: 'Investigación, wireframes y prototipos en Figma, con un proyecto práctico de principio a fin.',
    direccion: 'Portal de San Agustín 100, Arequipa', ciudad: 'Arequipa', latitud: -16.3989, longitud: -71.5350, capacidadMaxima: 15, precio: 0, ses: sesiones(11, 3, 18, 3) },
  { org: 'capacitador@demo.capacita', nombre: 'Fundamentos de Desarrollo Web', categoria: 'Tecnología', tema: 'Programación', nivel: 'BASICO',
    descripcion: 'HTML, CSS y JavaScript desde cero para construir tu primer sitio web.',
    direccion: 'Av. de la Cultura 733, Cusco', ciudad: 'Cusco', ...CUSCO, capacidadMaxima: 30, precio: 80, ses: sesiones(13, 5, 18, 3) },
  { org: 'lucia.paredes@demo.capacita', nombre: 'Liderazgo y Comunicación', categoria: 'Gestión', tema: 'Proyectos', nivel: 'BASICO',
    descripcion: 'Taller práctico: comunicación efectiva, feedback y liderazgo de equipos pequeños.',
    direccion: 'Calle Procuradores 50, Cusco', ciudad: 'Cusco', latitud: -13.5167, longitud: -71.9780, capacidadMaxima: 18, precio: 45, ses: sesiones(15, 2, 18, 3) },
];

// Ficha enriquecida de cada curso demo (texto ficticio de demostración). "temas" es el tema de cada sesión, en orden.
const INCLUYE_CERTIFICADO = 'Certificado verificable (con al menos 80 % de asistencia)';
const FICHAS = {
  'Análisis de Datos con Python': {
    resumen: 'Aprende a limpiar, analizar y visualizar datos reales con pandas y matplotlib.',
    incluye: `Cuadernos de práctica (notebooks)\nBase de datos de casos reales\n${INCLUYE_CERTIFICADO}`,
    requisitos: 'Laptop propia con Python 3 instalado\nLógica de programación básica (variables, listas y funciones)',
    invitados: [{ nombre: 'Ana Lucía Torres', cargo: 'Analista de datos senior', descripcion: 'Presenta un caso real de análisis en el sector comercio durante la última sesión.' }],
    preguntasFrecuentes: [
      { pregunta: '¿Necesito experiencia previa con Python?', respuesta: 'Solo lo básico: variables, listas y funciones. Si tienes dudas, la primera sesión repasa lo esencial.' },
      { pregunta: '¿Qué debo llevar?', respuesta: 'Tu laptop con Python 3 instalado. Las librerías necesarias se indican en la primera sesión.' },
    ],
    temas: ['Introducción a pandas y carga de datos', 'Limpieza y transformación', 'Visualización con matplotlib', 'Caso final y buenas prácticas'],
  },
  'Gestión de Proyectos Ágiles': {
    resumen: 'Scrum y Kanban en la práctica: backlog, sprints, tableros y métricas de equipo.',
    incluye: `Plantillas de backlog y de tablero\nSimulación guiada de un sprint\n${INCLUYE_CERTIFICADO}`,
    requisitos: 'No se requiere experiencia previa\nIdealmente, haber trabajado alguna vez en equipo',
    invitados: [],
    preguntasFrecuentes: [
      { pregunta: '¿Es para equipos o para personas?', respuesta: 'Sirve para ambos: se trabaja en grupos pequeños con un proyecto simulado.' },
    ],
    temas: ['Fundamentos ágiles y roles', 'Backlog e historias de usuario', 'Sprint planning y tablero Kanban', 'Métricas y retrospectiva'],
  },
  'Ciberseguridad para Equipos': {
    resumen: 'Reconoce el phishing, protege tus cuentas y aprende a responder ante un incidente.',
    incluye: `Guía de buenas prácticas para el equipo\nSimulacro de phishing\n${INCLUYE_CERTIFICADO}`,
    requisitos: 'Uso básico de correo electrónico y navegador',
    invitados: [{ nombre: 'Rosa Mendívil', cargo: 'Especialista en respuesta a incidentes', descripcion: 'Dirige el simulacro de la última sesión.' }],
    preguntasFrecuentes: [
      { pregunta: '¿Por qué el grupo es reducido?', respuesta: 'Para que todas las personas participen en el simulacro y reciban retroalimentación individual.' },
    ],
    temas: ['Amenazas comunes y phishing', 'Contraseñas y acceso seguro', 'Respuesta ante incidentes'],
  },
  'Diseño UX/UI desde Cero': {
    resumen: 'De la investigación al prototipo: diseña tu primer producto digital en Figma.',
    incluye: `Archivo base de Figma\nProyecto práctico de principio a fin\n${INCLUYE_CERTIFICADO}`,
    requisitos: 'Laptop propia\nCuenta gratuita de Figma',
    invitados: [{ nombre: 'Camila Quispe', cargo: 'Diseñadora UX', descripcion: 'Comparte su proceso de investigación con usuarios.' }],
    preguntasFrecuentes: [
      { pregunta: '¿Tengo que saber dibujar?', respuesta: 'No. El diseño de interfaces se trabaja con formas y componentes; no hace falta dibujar.' },
    ],
    temas: ['Investigación y definición del problema', 'Wireframes y flujos', 'Prototipo y presentación'],
  },
  'Fundamentos de Desarrollo Web': {
    resumen: 'HTML, CSS y JavaScript desde cero para construir tu primer sitio web.',
    incluye: `Proyecto final: tu propio sitio web\nEjercicios con soluciones comentadas\n${INCLUYE_CERTIFICADO}`,
    requisitos: 'Laptop propia\nNo se requiere experiencia previa',
    invitados: [],
    preguntasFrecuentes: [
      { pregunta: '¿Con esto puedo conseguir empleo?', respuesta: 'Es una base sólida para seguir aprendiendo; no es un curso de especialización.' },
    ],
    temas: ['Estructura con HTML', 'Estilos con CSS', 'Diseño adaptable (responsive)', 'JavaScript básico', 'Proyecto final'],
  },
  'Liderazgo y Comunicación': {
    resumen: 'Taller práctico de comunicación efectiva, feedback y liderazgo de equipos pequeños.',
    incluye: `Ejercicios en grupo\nGuía para conversaciones difíciles\n${INCLUYE_CERTIFICADO}`,
    requisitos: null,
    invitados: [],
    preguntasFrecuentes: [],
    temas: ['Comunicación efectiva y escucha activa', 'Feedback y liderazgo de equipos'],
  },
  'Excel Aplicado a Reportes': {
    resumen: 'Tablas dinámicas, fórmulas y tableros para reportes de gestión.',
    incluye: `Archivo de práctica con datos de ejemplo\nPlantilla de tablero de reportes\n${INCLUYE_CERTIFICADO}`,
    requisitos: 'Laptop con Excel 2016 o superior\nManejo básico de hojas de cálculo',
    invitados: [],
    preguntasFrecuentes: [],
    temas: ['Fórmulas y funciones clave', 'Tablas dinámicas', 'Tablero de reportes'],
  },
  'Redacción Profesional': {
    resumen: 'Correos, informes y propuestas claras: estructura, tono y revisión.',
    incluye: `Plantillas de correo e informe\nRevisión de un texto propio\n${INCLUYE_CERTIFICADO}`,
    requisitos: 'Un texto propio para revisar (opcional)',
    invitados: [],
    preguntasFrecuentes: [],
    temas: ['Estructura y claridad', 'Tono y registro', 'Revisión y entrega'],
  },
};
// Separa la ficha de un curso en sus campos y los temas ya aplicados a sus sesiones.
function conFicha(nombre, ses) {
  const { temas, ...campos } = FICHAS[nombre];
  return { campos, sesiones: ses.map((s, i) => ({ ...s, titulo: temas[i] ?? null })) };
}

// Repetible: borra solo lo creado por los capacitadores demo y lo vuelve a crear.
const organizadorIds = usuarios.filter((u) => u.rol === 'CAPACITADOR').map((u) => porEmail[u.email].id);
const conPortada = await prisma.capacitacion.findMany({
  where: { organizadorId: { in: organizadorIds }, portada: { not: null } },
  select: { portada: true },
});
for (const { portada } of conPortada) await borrarPortada(portada); // evita archivos huérfanos
await prisma.inscripcion.deleteMany({ where: { capacitacion: { organizadorId: { in: organizadorIds } } } });
await prisma.capacitacion.deleteMany({ where: { organizadorId: { in: organizadorIds } } });

const creadas = [];
for (const { org, ses, ...c } of cursos) {
  const ficha = conFicha(c.nombre, ses);
  const creada = await prisma.capacitacion.create({
    data: { ...c, ...ficha.campos, estado: 'PUBLICADA', organizadorId: porEmail[org].id, sesiones: { create: ficha.sesiones } },
  });
  await asignarPortadaDemo(prisma, creada);
  creadas.push(creada);
}

// Ana ya tiene dos capacitaciones guardadas, para ver la pantalla "Guardados" con datos.
await prisma.favorito.createMany({
  data: creadas.slice(0, 2).map((c) => ({ usuarioId: porEmail['participante@demo.capacita'].id, capacitacionId: c.id })),
});

// Capacitación EN CURSO (ya inició) para demostrar el seguimiento: dos sesiones pasadas y una futura.
// Las inscripciones se crean directo en la base porque la API cierra las inscripciones al iniciar.
const fichaExcel = conFicha('Excel Aplicado a Reportes', [...sesiones(-4, 2, 18, 3), ...sesiones(3, 1, 18, 3)]);
const enCurso = await prisma.capacitacion.create({
  data: {
    organizadorId: porEmail['capacitador@demo.capacita'].id,
    nombre: 'Excel Aplicado a Reportes', categoria: 'Gestión', tema: 'Proyectos', nivel: 'INTERMEDIO',
    descripcion: 'Tablas dinámicas, fórmulas y tableros para reportes de gestión (curso en marcha de demostración).',
    direccion: 'Av. de la Cultura 733, Cusco', ciudad: 'Cusco', ...CUSCO, capacidadMaxima: 20, precio: 50, estado: 'PUBLICADA',
    ...fichaExcel.campos,
    sesiones: { create: fichaExcel.sesiones },
  },
  include: { sesiones: { orderBy: { inicio: 'asc' } } },
});
await asignarPortadaDemo(prisma, enCurso);
const [primeraSesion] = enCurso.sesiones;
const asistentes = [
  { email: 'participante@demo.capacita', presente: true, referencia: 'SIM-DEMO0001' },
  { email: 'participante2@demo.capacita', presente: false, referencia: 'SIM-DEMO0002' },
];
for (const a of asistentes) {
  await prisma.inscripcion.create({
    data: {
      usuarioId: porEmail[a.email].id,
      capacitacionId: enCurso.id,
      estado: 'CONFIRMADA',
      pago: { create: { monto: 50, estado: 'COMPLETADO', metodo: 'YAPE', referencia: a.referencia } },
      // La primera sesión ya tiene asistencia registrada; la segunda queda sin registrar.
      asistencias: { create: [{ sesionId: primeraSesion.id, presente: a.presente }] },
    },
  });
}

// Capacitación TERMINADA para demostrar certificado y valoración: tres sesiones ya realizadas.
// Ana asistió a las 3 (obtiene certificado, aún sin valorar); Luis asistió a 1 de 3 (no llega al 80 %) y ya valoró.
const fichaRedaccion = conFicha('Redacción Profesional', sesiones(-14, 3, 18, 3));
const terminada = await prisma.capacitacion.create({
  data: {
    organizadorId: porEmail['lucia.paredes@demo.capacita'].id,
    nombre: 'Redacción Profesional', categoria: 'Gestión', tema: 'Comunicación', nivel: 'BASICO',
    descripcion: 'Correos, informes y propuestas claras: estructura, tono y revisión (curso terminado de demostración).',
    direccion: 'Calle Procuradores 50, Cusco', ciudad: 'Cusco', latitud: -13.5167, longitud: -71.9780,
    capacidadMaxima: 20, precio: 40, estado: 'PUBLICADA',
    ...fichaRedaccion.campos,
    sesiones: { create: fichaRedaccion.sesiones },
  },
  include: { sesiones: { orderBy: { inicio: 'asc' } } },
});
await asignarPortadaDemo(prisma, terminada);
const alumnos = [
  { email: 'participante@demo.capacita', presentes: [true, true, true], referencia: 'SIM-DEMO0003' },
  { email: 'participante2@demo.capacita', presentes: [true, false, false], referencia: 'SIM-DEMO0004',
    valoracion: { puntuacion: 4, comentario: 'Buenos ejemplos y ejercicios; faltó un poco más de práctica en clase.' } },
];
for (const a of alumnos) {
  await prisma.inscripcion.create({
    data: {
      usuarioId: porEmail[a.email].id,
      capacitacionId: terminada.id,
      estado: 'CONFIRMADA',
      pago: { create: { monto: 40, estado: 'COMPLETADO', metodo: 'TARJETA', referencia: a.referencia } },
      asistencias: { create: terminada.sesiones.map((s, k) => ({ sesionId: s.id, presente: a.presentes[k] })) },
      ...(a.valoracion && { valoracion: { create: a.valoracion } }),
    },
  });
}

console.log(`Seed listo. Usuarios demo (clave ${CLAVE_DEMO}): ${usuarios.map((u) => u.email).join(', ')}`);
await prisma.$disconnect();
