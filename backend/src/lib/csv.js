// Utilidades para exportar reportes en CSV (se abren bien en Excel).

// Una celda que empieza con = + - @ (o tabulación/retorno) puede ejecutarse como fórmula en Excel
// ("inyección de fórmulas" con datos escritos por usuarios). Se neutraliza anteponiendo una comilla.
function celda(valor) {
  if (valor === null || valor === undefined) return '';
  let texto = valor instanceof Date ? valor.toISOString() : String(valor);
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return /[",\n\r;]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

// columnas: [{ titulo, valor: (fila) => ... }]. Incluye BOM para que Excel respete las tildes (UTF-8).
export function aCsv(filas, columnas) {
  const encabezado = columnas.map((c) => celda(c.titulo)).join(',');
  const cuerpo = filas.map((f) => columnas.map((c) => celda(c.valor(f))).join(','));
  return `﻿${[encabezado, ...cuerpo].join('\r\n')}\r\n`;
}
