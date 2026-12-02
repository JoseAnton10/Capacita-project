// Regla de certificación (supuesto por validar con el equipo; el informe no la fija):
// el certificado requiere inscripción confirmada, capacitación terminada y al menos 80 %
// de asistencia sobre el TOTAL de sesiones. Valorar requiere inscripción confirmada y capacitación terminada.
export const MINIMO_CERTIFICADO = 80;

// Una capacitación "terminó" cuando todas sus sesiones ya finalizaron.
export function progresoInscripcion(estado, sesiones, asistencias, ahora = new Date()) {
  const terminada = sesiones.length > 0 && sesiones.every((s) => new Date(s.fin) <= ahora);
  const ids = new Set(sesiones.map((s) => s.id));
  const presentes = asistencias.filter((a) => a.presente && ids.has(a.sesionId)).length;
  const confirmada = estado === 'CONFIRMADA';
  return {
    terminada,
    sesionesTotal: sesiones.length,
    presentes,
    porcentajeAsistencia: sesiones.length ? Math.round((presentes / sesiones.length) * 100) : 0,
    minimoCertificado: MINIMO_CERTIFICADO,
    // Comparación exacta (sin redondear): 79,6 % no cuenta como 80 %.
    certificable: confirmada && terminada && presentes * 100 >= MINIMO_CERTIFICADO * sesiones.length,
    puedeValorar: confirmada && terminada,
  };
}
