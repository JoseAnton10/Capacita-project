// Perfiles públicos de los capacitadores DEMO (personas e institución ficticias; ilustraciones propias).
// Las imágenes viven en prisma/perfiles-demo/ y se copian a uploads/perfiles al asignarlas, igual que cuando
// un capacitador sube su foto desde la web.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { borrarFoto, guardarFoto } from '../src/lib/fotosPerfil.js';

const CARPETA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'perfiles-demo');

export const PERFILES_DEMO = {
  'capacitador@demo.capacita': {
    archivo: 'jorge-salas.png',
    tipoOrganizador: 'PERSONA',
    biografia: 'Ingeniero de sistemas dedicado al análisis de datos y al desarrollo web. Enseña con proyectos reales, paso a paso, para que cada sesión termine con algo que puedas usar.',
  },
  'lucia.paredes@demo.capacita': {
    archivo: 'lucia-paredes.png',
    tipoOrganizador: 'PERSONA',
    biografia: 'Consultora en gestión de proyectos y comunicación profesional. Acompaña a equipos pequeños a trabajar con claridad: planificar, comunicar y entregar.',
  },
  'mario.huaman@demo.capacita': {
    archivo: 'centro-andino.png',
    tipoOrganizador: 'INSTITUCION',
    nombreOrganizacion: 'Centro Andino de Ciberseguridad',
    biografia: 'Equipo de especialistas en seguridad de la información que capacita a empresas e instituciones en buenas prácticas, prevención del phishing y respuesta ante incidentes.',
  },
  'valeria.rojas@demo.capacita': {
    archivo: 'valeria-rojas.png',
    tipoOrganizador: 'PERSONA',
    biografia: 'Diseñadora de producto. Trabaja con equipos de Cusco y Lima en investigación con usuarios y prototipado en Figma.',
  },
};

// Aplica el perfil demo a un usuario (por su correo). Reemplaza la foto anterior si la había.
export async function aplicarPerfilDemo(prisma, usuario) {
  const perfil = PERFILES_DEMO[usuario.email];
  if (!perfil) return;
  const foto = await guardarFoto(usuario.id, await readFile(path.join(CARPETA, perfil.archivo)), 'png');
  await prisma.usuario.update({
    where: { id: usuario.id },
    data: {
      tipoOrganizador: perfil.tipoOrganizador,
      nombreOrganizacion: perfil.nombreOrganizacion ?? null,
      biografia: perfil.biografia,
      foto,
    },
  });
  if (usuario.foto) await borrarFoto(usuario.foto);
}
