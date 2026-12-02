import 'dotenv/config';

function requerida(nombre) {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre} (revisa backend/.env)`);
  return valor;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: requerida('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  // Sin servicio de correo real: en desarrollo el enlace de recuperación se muestra en pantalla.
  // En producción queda desactivado salvo que se active expresamente (CORREO_SIMULADO=true).
  correoSimulado: process.env.CORREO_SIMULADO
    ? process.env.CORREO_SIMULADO === 'true'
    : process.env.NODE_ENV !== 'production',
};
