// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Servicio de Auditoría de Seguridad y Control ║
// ║  Persiste eventos críticos en PostgreSQL + logs estructurados║
// ╚══════════════════════════════════════════════════════════════╝

import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { logger } from '../telemetry/logger';
import { getTraceContext } from '../telemetry/tracing';

export interface AuditEventInput {
  idUsuario?: number | null;
  accion: string;
  recurso: string;
  recursoId?: string | number | null;
  detalles?: Record<string, unknown>;
}

/**
 * Registra un evento de auditoría de forma asíncrona sin bloquear la respuesta HTTP.
 */
export function registrarAuditoria(input: AuditEventInput): void {
  const ctx = getTraceContext();
  const idUsuario = input.idUsuario ?? ctx?.userId ?? null;
  const recursoId =
    input.recursoId !== undefined && input.recursoId !== null
      ? String(input.recursoId)
      : null;

  logger.info(
    {
      audit: true,
      accion: input.accion,
      recurso: input.recurso,
      recursoId,
      idUsuario,
      detalles: input.detalles,
    },
    `Auditoría: ${input.accion} sobre ${input.recurso}`
  );

  prisma.auditLog
    .create({
      data: {
        id_usuario: idUsuario,
        accion: input.accion,
        recurso: input.recurso,
        recurso_id: recursoId,
        ip: ctx?.ip || null,
        user_agent: ctx?.userAgent || null,
        request_id: ctx?.requestId || null,
        detalles: (input.detalles as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      },
    })
    .catch((err) => {
      logger.warn(
        { err: err instanceof Error ? err.message : String(err), accion: input.accion },
        'No se pudo persistir evento de auditoría en PostgreSQL'
      );
    });
}
