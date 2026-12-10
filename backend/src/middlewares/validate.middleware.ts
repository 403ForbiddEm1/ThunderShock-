// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Middleware de Validación con Zod             ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

type RequestLocation = 'body' | 'params' | 'query';

export function validate(schema: ZodSchema, location: RequestLocation = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[location]);
    if (!result.success) {
      const primerMensaje = result.error.issues[0]?.message || 'Datos de entrada inválidos';
      res.status(400).json({
        mensaje: primerMensaje,
        errores: result.error.issues.map((issue) => ({
          campo: issue.path.join('.'),
          detalle: issue.message,
        })),
      });
      return;
    }

    // Asignar datos saneados y tipados
    (req as any)[location] = result.data;
    next();
  };
}
