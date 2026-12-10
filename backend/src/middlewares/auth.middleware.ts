// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Middleware JWT + RBAC + Multi-Vivienda       ║
// ║  Verifica firma HS256, resuelve tenant y traza usuario       ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import prisma from '../config/prisma';
import { tenantCache } from '../utils/cache';
import { setTraceUser } from '../telemetry/tracing';
import { authEventsTotal } from '../telemetry/metrics';
import type { JwtPayload } from '../types';

export interface AuthRequest extends Request {
  user?: JwtPayload;
  viviendaId?: number;
}

async function resolveViviendaForUser(userId: number, rol: 'admin' | 'usuario'): Promise<number> {
  const cacheKey = `user:${userId}`;
  const cached = tenantCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const viviendaPropia = await prisma.vivienda.findFirst({
    where: { id_usuario: userId },
    select: { id_vivienda: true },
    orderBy: { id_vivienda: 'asc' },
  });

  if (viviendaPropia) {
    tenantCache.set(cacheKey, viviendaPropia.id_vivienda);
    return viviendaPropia.id_vivienda;
  }

  // Si es administrador global y no tiene vivienda asignada directamente, toma la principal
  if (rol === 'admin') {
    const primera = await prisma.vivienda.findFirst({
      select: { id_vivienda: true },
      orderBy: { id_vivienda: 'asc' },
    });
    const fallbackId = primera?.id_vivienda ?? 1;
    tenantCache.set(cacheKey, fallbackId);
    return fallbackId;
  }

  return 1;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.header('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  if (!token) {
    authEventsTotal.inc({ event: 'token_missing' });
    res.status(401).json({
      mensaje: 'Acceso denegado. Token no proporcionado.',
      message: 'Acceso denegado. Token no proporcionado.',
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    }) as JwtPayload;

    req.user = decoded;

    // Permitir que un admin consulte otra vivienda con ?viviendaId=N si lo necesita
    const queryViv = req.query.viviendaId ? Number(req.query.viviendaId) : undefined;
    if (decoded.rol === 'admin' && queryViv && Number.isInteger(queryViv) && queryViv > 0) {
      req.viviendaId = queryViv;
    } else if (decoded.id_vivienda) {
      req.viviendaId = decoded.id_vivienda;
    } else {
      req.viviendaId = await resolveViviendaForUser(decoded.id, decoded.rol);
    }

    setTraceUser(decoded.id, decoded.rol, req.viviendaId);
    next();
  } catch {
    authEventsTotal.inc({ event: 'token_invalid' });
    res.status(401).json({
      mensaje: 'Token inválido o expirado',
      message: 'Token inválido o expirado',
    });
  }
};

export function requireRole(...allowedRoles: Array<'admin' | 'usuario'>) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !allowedRoles.includes(req.user.rol)) {
      authEventsTotal.inc({ event: 'forbidden' });
      res.status(403).json({
        mensaje: 'No tienes permisos suficientes para realizar esta acción',
      });
      return;
    }
    next();
  };
}
