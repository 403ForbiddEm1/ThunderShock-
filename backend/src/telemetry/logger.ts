// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Logger Estructurado (Pino)                  ║
// ║  Redacción automática de secretos + correlación Trace/ReqID ║
// ╚══════════════════════════════════════════════════════════════╝

import pino from 'pino';
import pinoHttp from 'pino-http';
import { env } from '../config/env';
import { getTraceContext } from './tracing';

export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: env.OTEL_SERVICE_NAME,
    env: env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  // Redactar automáticamente credenciales, tokens y claves sensibles
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-metrics-token"]',
      'body.contraseña',
      'body.contrasena',
      'body.password',
      'body.clave_secreta',
      'contraseña',
      'contrasena',
      'password',
      'clave_secreta',
      'token',
    ],
    censor: '[REDACTED]',
  },
  mixin() {
    const ctx = getTraceContext();
    if (!ctx) return {};
    return {
      requestId: ctx.requestId,
      traceId: ctx.traceId,
      spanId: ctx.spanId,
      ...(ctx.userId ? { userId: ctx.userId } : {}),
      ...(ctx.viviendaId ? { viviendaId: ctx.viviendaId } : {}),
    };
  },
  ...(env.LOG_PRETTY && env.NODE_ENV !== 'production'
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
});

export const httpLoggerMiddleware = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const ctx = getTraceContext();
    const id = ctx?.requestId || (res.getHeader('X-Request-Id') as string) || 'req';
    return id;
  },
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  // Evitar ruido excesivo en scrapes frecuentes de Prometheus / healthchecks
  autoLogging: {
    ignore: (req) => req.url === '/api/health' || req.url === '/api/metrics',
  },
  serializers: {
    req(req) {
      return {
        method: req.method,
        url: req.url,
        remoteAddress: req.remoteAddress,
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
});
