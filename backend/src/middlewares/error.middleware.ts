// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Manejador Centralizado de Errores            ║
// ║  Traduce errores de Prisma, Zod y JSON sin filtrar stacks    ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../telemetry/logger';
import { getTraceContext } from '../telemetry/tracing';
import { dbErrorsTotal } from '../telemetry/metrics';
import { env } from '../config/env';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const ctx = getTraceContext();
  const requestId = ctx?.requestId;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      mensaje: err.message,
      request_id: requestId,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      mensaje: err.issues[0]?.message || 'Datos de entrada inválidos',
      errores: err.issues.map((i) => ({ campo: i.path.join('.'), detalle: i.message })),
      request_id: requestId,
    });
    return;
  }

  // JSON malformado en el body
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      mensaje: 'El cuerpo JSON enviado tiene un formato inválido',
      request_id: requestId,
    });
    return;
  }

  // Errores tipados de Prisma / PostgreSQL
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    dbErrorsTotal.inc({ code: err.code });
    logger.warn({ code: err.code, meta: err.meta }, 'Error controlado de Prisma');

    if (err.code === 'P2002') {
      res.status(409).json({
        mensaje: 'Ya existe un registro con esos datos únicos',
        request_id: requestId,
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        mensaje: 'El recurso solicitado no existe',
        request_id: requestId,
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        mensaje: 'Referencia inválida a un registro relacionado (clave foránea)',
        request_id: requestId,
      });
      return;
    }
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    dbErrorsTotal.inc({ code: 'DB_INIT_ERROR' });
    logger.error({ err: err.message }, 'PostgreSQL no disponible o pendiente de conexión');
    res.status(503).json({
      mensaje:
        'Base de datos PostgreSQL no disponible. Verifique DATABASE_URL (Local o Neon).',
      request_id: requestId,
    });
    return;
  }

  logger.error(
    {
      err: err instanceof Error ? { message: err.message, stack: err.stack } : String(err),
    },
    'Error interno no controlado'
  );

  res.status(500).json({
    mensaje: 'Error interno del servidor',
    request_id: requestId,
    ...(env.NODE_ENV === 'development' && err instanceof Error
      ? { detalle: err.message }
      : {}),
  });
}
