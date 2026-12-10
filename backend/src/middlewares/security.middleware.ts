// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Middlewares de Seguridad & Rate Limiting     ║
// ║  Protección anti fuerza bruta, abuso de actuadores y DoS     ║
// ╚══════════════════════════════════════════════════════════════╝

import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';
import { authEventsTotal } from '../telemetry/metrics';
import { logger } from '../telemetry/logger';

// Limitador estricto para /api/auth/login y /api/auth/register
export const authRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    authEventsTotal.inc({ event: 'rate_limited' });
    logger.warn({ ip: req.ip, path: req.originalUrl }, 'Rate limit excedido en autenticación');
    res.status(429).json({
      mensaje: 'Demasiados intentos de autenticación. Por favor espere unos minutos.',
    });
  },
});

// Limitador para comandos de control eléctrico (toggle, corte general, desbalance)
export const controlRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn({ ip: req.ip, path: req.originalUrl }, 'Rate limit excedido en control eléctrico');
    res.status(429).json({
      mensaje: 'Demasiadas operaciones de control seguidas. Intente nuevamente en unos segundos.',
    });
  },
});

// Limitador general para el resto de la API
export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || req.path === '/metrics',
  handler: (_req, res) => {
    res.status(429).json({
      mensaje: 'Límite de peticiones excedido. Intente nuevamente más tarde.',
    });
  },
});
