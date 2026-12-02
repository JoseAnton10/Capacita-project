import jwt from 'jsonwebtoken';
import { config } from '../config.js';

// Exige un token válido: Authorization: Bearer <token>
export function requiereAuth(req, res, next) {
  const cabecera = req.headers.authorization ?? '';
  const [tipo, token] = cabecera.split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Debes iniciar sesión.' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.usuario = { id: payload.sub, rol: payload.rol };
    next();
  } catch {
    res.status(401).json({ error: 'Sesión inválida o expirada.' });
  }
}

// Como requiereAuth, pero sin token (o con token inválido) la petición sigue como visitante.
export function authOpcional(req, _res, next) {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo === 'Bearer' && token) {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      req.usuario = { id: payload.sub, rol: payload.rol };
    } catch {
      // token inválido: se trata como visitante
    }
  }
  next();
}

// Restringe una ruta a ciertos roles. Úsalo después de requiereAuth.
export function requiereRol(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.usuario?.rol)) {
      return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
    }
    next();
  };
}
