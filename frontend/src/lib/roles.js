// El diseño habla de Estudiante / Docente / Administrador;
// en la base de datos y la API los roles son PARTICIPANTE / CAPACITADOR / ADMINISTRADOR.
export const ROLES = [
  { valor: 'PARTICIPANTE', etiqueta: 'Estudiante', icono: '/assets/student.png' },
  { valor: 'CAPACITADOR', etiqueta: 'Docente', icono: '/assets/teacher.png' },
  { valor: 'ADMINISTRADOR', etiqueta: 'Administrador', icono: '/assets/admin.png' },
]

export const etiquetaRol = (valor) => ROLES.find((r) => r.valor === valor)?.etiqueta ?? valor
