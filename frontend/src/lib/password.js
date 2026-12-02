// Reglas de contraseña (las mismas que valida la API): 8+ caracteres, una mayúscula, un número y un símbolo.
export const reglasPassword = (v) => ({
  largo: v.length >= 8,
  mayuscula: /[A-ZÁÉÍÓÚÑ]/.test(v),
  numero: /\d/.test(v),
  simbolo: /[^A-Za-z0-9ÁÉÍÓÚáéíóúÑñ\s]/.test(v),
})

export const passwordValida = (v) => Object.values(reglasPassword(v)).every(Boolean)
