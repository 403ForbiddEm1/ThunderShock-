// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador de Telemetría, Salud y Auditoría ║
// ║  Health/Readiness, Prometheus, Trazas, Sensores y AuditLog   ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma, { checkDatabaseHealth } from '../config/prisma';
import { env } from '../config/env';
import type { AuthRequest } from '../middlewares/auth.middleware';
import {
  metricsRegistry,
  getRuntimeStatsSnapshot,
  electricalAnomaliesTotal,
} from '../telemetry/metrics';
import { getRecentSpans } from '../telemetry/tracing';
import { logger } from '../telemetry/logger';
import type { JwtPayload } from '../types';

// ─── GET /api/health (Liveness Probe) ───────────────────────────
export const getHealth = (_req: Request, res: Response): void => {
  res.json({
    status: 'ok',
    service: 'ThunderShock API',
    version: '2.0.0',
    environment: env.NODE_ENV,
    uptime_seconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

// ─── GET /api/ready (Readiness Probe — Verifica PostgreSQL/Neon) ─
export const getReadiness = async (_req: Request, res: Response): Promise<void> => {
  const db = await checkDatabaseHealth();
  const statusCode = db.connected ? 200 : 503;

  res.status(statusCode).json({
    status: db.connected ? 'ready' : 'degraded',
    database: {
      provider: 'postgresql',
      orm: 'prisma',
      ...db,
    },
    timestamp: new Date().toISOString(),
  });
};

// ─── GET /api/metrics (Formato Prometheus / OpenMetrics) ────────
export const getPrometheusMetrics = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // En producción o si METRICS_TOKEN está configurado, proteger acceso a métricas internas
    if (env.METRICS_TOKEN || env.NODE_ENV === 'production') {
      const headerToken = req.header('x-metrics-token');
      const bearer = req.header('Authorization')?.startsWith('Bearer ')
        ? req.header('Authorization')!.slice(7).trim()
        : undefined;

      let authorized = false;
      if (env.METRICS_TOKEN && (headerToken === env.METRICS_TOKEN || bearer === env.METRICS_TOKEN)) {
        authorized = true;
      } else if (bearer) {
        try {
          const decoded = jwt.verify(bearer, env.JWT_SECRET, {
            algorithms: ['HS256'],
          }) as JwtPayload;
          authorized = decoded.rol === 'admin';
        } catch {
          authorized = false;
        }
      }

      if (!authorized) {
        res.status(401).json({
          mensaje: 'No autorizado para consultar métricas Prometheus',
        });
        return;
      }
    }

    res.setHeader('Content-Type', metricsRegistry.contentType);
    const metrics = await metricsRegistry.metrics();
    res.send(metrics);
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/telemetry/resumen (Snapshot JSON de Observabilidad) ─
export const getTelemetryResumen = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const runtime = getRuntimeStatsSnapshot();
    const dbHealth = await checkDatabaseHealth();
    const recentSpans = getRecentSpans(25);

    let lecturasRecientes: any[] = [];
    let totalAnomalias24h = 0;

    if (dbHealth.connected) {
      const hace24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const [lecturas, anomaliasCount] = await Promise.all([
        prisma.telemetriaLectura.findMany({
          where: { id_vivienda: viviendaId },
          orderBy: { creado_en: 'desc' },
          take: 15,
          include: {
            equipo: { select: { nombre_equipo: true } },
          },
        }),
        prisma.telemetriaLectura.count({
          where: {
            id_vivienda: viviendaId,
            anomalia: true,
            creado_en: { gte: hace24h },
          },
        }),
      ]);

      lecturasRecientes = lecturas.map((l) => ({
        id_lectura: l.id_lectura,
        equipo: l.equipo?.nombre_equipo ?? 'Medidor General',
        voltaje_v: Number(l.voltaje_v),
        corriente_a: Number(l.corriente_a),
        potencia_w: Number(l.potencia_w),
        factor_potencia: l.factor_potencia !== null ? Number(l.factor_potencia) : null,
        frecuencia_hz: l.frecuencia_hz !== null ? Number(l.frecuencia_hz) : null,
        temperatura_c: l.temperatura_c !== null ? Number(l.temperatura_c) : null,
        desbalance_pct: l.desbalance_pct !== null ? Number(l.desbalance_pct) : null,
        anomalia: l.anomalia,
        detalle_anomalia: l.detalle_anomalia,
        creado_en: l.creado_en.toISOString(),
      }));
      totalAnomalias24h = anomaliasCount;
    }

    res.json({
      runtime,
      database: dbHealth,
      telemetria_electrica: {
        vivienda_id: viviendaId,
        anomalias_ultimas_24h: totalAnomalias24h,
        ultimas_lecturas: lecturasRecientes,
      },
      trazas_recientes: recentSpans,
    });
  } catch (error) {
    next(error);
  }
};

function detectarAnomaliasElectricas(input: {
  voltaje_v: number;
  factor_potencia?: number | null;
  frecuencia_hz?: number | null;
  temperatura_c?: number | null;
  desbalance_pct?: number | null;
}): { anomalia: boolean; motivos: string[]; tipos: string[] } {
  const motivos: string[] = [];
  const tipos: string[] = [];

  // Rango nominal residencial 120V (±10%: 108-132V) o 240V (±10%: 216-264V)
  const v = input.voltaje_v;
  const es120Valido = v >= 108 && v <= 132;
  const es240Valido = v >= 208 && v <= 255;
  if (v > 0 && !es120Valido && !es240Valido) {
    motivos.push(`Voltaje fuera de rango nominal (${v}V)`);
    tipos.push('voltaje_fuera_rango');
  }

  if (input.factor_potencia !== undefined && input.factor_potencia !== null && input.factor_potencia < 0.85) {
    motivos.push(`Factor de potencia bajo (${input.factor_potencia})`);
    tipos.push('bajo_factor_potencia');
  }

  if (
    input.frecuencia_hz !== undefined &&
    input.frecuencia_hz !== null &&
    (input.frecuencia_hz < 59.2 || input.frecuencia_hz > 60.8)
  ) {
    motivos.push(`Desviación de frecuencia de red (${input.frecuencia_hz}Hz)`);
    tipos.push('frecuencia_inestable');
  }

  if (input.temperatura_c !== undefined && input.temperatura_c !== null && input.temperatura_c > 75) {
    motivos.push(`Sobretemperatura detectada (${input.temperatura_c}°C)`);
    tipos.push('sobretemperatura');
  }

  if (input.desbalance_pct !== undefined && input.desbalance_pct !== null && input.desbalance_pct >= 25) {
    motivos.push(`Desbalance severo de fases (${input.desbalance_pct}%)`);
    tipos.push('desbalance_fases');
  }

  return {
    anomalia: motivos.length > 0,
    motivos,
    tipos,
  };
}

// ─── POST /api/telemetry/lecturas (Ingesta IoT / Sensores) ──────
export const registrarLecturaTelemetria = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const {
      id_equipo,
      voltaje_v,
      corriente_a,
      potencia_w,
      factor_potencia,
      frecuencia_hz,
      temperatura_c,
      desbalance_pct,
    } = req.body;

    if (id_equipo) {
      const eq = await prisma.equipo.findFirst({
        where: { id_equipo, habitacion: { id_vivienda: viviendaId } },
        select: { id_equipo: true },
      });
      if (!eq) {
        res.status(403).json({
          mensaje: 'El equipo indicado no pertenece a su vivienda',
        });
        return;
      }
    }

    const fp = factor_potencia ?? 1;
    const potenciaCalculada =
      potencia_w !== undefined
        ? potencia_w
        : Number((voltaje_v * corriente_a * fp).toFixed(2));

    const deteccion = detectarAnomaliasElectricas({
      voltaje_v,
      factor_potencia,
      frecuencia_hz,
      temperatura_c,
      desbalance_pct,
    });

    if (deteccion.anomalia) {
      for (const tipo of deteccion.tipos) {
        electricalAnomaliesTotal.inc({
          tipo,
          vivienda_id: String(viviendaId),
        });
      }
      logger.warn(
        {
          viviendaId,
          id_equipo: id_equipo ?? null,
          voltaje_v,
          corriente_a,
          motivos: deteccion.motivos,
        },
        'Anomalía eléctrica detectada en lectura de telemetría'
      );
    }

    const lectura = await prisma.telemetriaLectura.create({
      data: {
        id_vivienda: viviendaId,
        id_equipo: id_equipo ?? null,
        voltaje_v,
        corriente_a,
        potencia_w: potenciaCalculada,
        factor_potencia: factor_potencia ?? null,
        frecuencia_hz: frecuencia_hz ?? null,
        temperatura_c: temperatura_c ?? null,
        desbalance_pct: desbalance_pct ?? null,
        anomalia: deteccion.anomalia,
        detalle_anomalia: deteccion.anomalia
          ? deteccion.motivos.join('; ').slice(0, 160)
          : null,
      },
    });

    res.status(201).json({
      mensaje: deteccion.anomalia
        ? 'Lectura registrada con alerta de anomalía eléctrica'
        : 'Lectura de telemetría registrada correctamente',
      id_lectura: lectura.id_lectura,
      anomalia: deteccion.anomalia,
      alertas: deteccion.motivos,
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/telemetry/lecturas ────────────────────────────────
export const listarLecturasTelemetria = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const { limit, offset, solo_anomalias } = req.query as unknown as {
      limit: number;
      offset: number;
      solo_anomalias?: boolean;
    };

    const where = {
      id_vivienda: viviendaId,
      ...(solo_anomalias ? { anomalia: true } : {}),
    };

    const [total, items] = await Promise.all([
      prisma.telemetriaLectura.count({ where }),
      prisma.telemetriaLectura.findMany({
        where,
        orderBy: { creado_en: 'desc' },
        take: limit,
        skip: offset,
        include: {
          equipo: { select: { nombre_equipo: true } },
        },
      }),
    ]);

    res.json({
      total,
      limit,
      offset,
      lecturas: items.map((l) => ({
        id_lectura: l.id_lectura,
        id_equipo: l.id_equipo,
        equipo: l.equipo?.nombre_equipo ?? 'Medidor General',
        voltaje_v: Number(l.voltaje_v),
        corriente_a: Number(l.corriente_a),
        potencia_w: Number(l.potencia_w),
        factor_potencia: l.factor_potencia !== null ? Number(l.factor_potencia) : null,
        frecuencia_hz: l.frecuencia_hz !== null ? Number(l.frecuencia_hz) : null,
        temperatura_c: l.temperatura_c !== null ? Number(l.temperatura_c) : null,
        desbalance_pct: l.desbalance_pct !== null ? Number(l.desbalance_pct) : null,
        anomalia: l.anomalia,
        detalle_anomalia: l.detalle_anomalia,
        creado_en: l.creado_en.toISOString(),
      })),
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/telemetry/auditoria (Solo Admin) ──────────────────
export const listarAuditoria = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { limit, offset } = req.query as unknown as {
      limit: number;
      offset: number;
    };

    const [total, logs] = await Promise.all([
      prisma.auditLog.count(),
      prisma.auditLog.findMany({
        orderBy: { creado_en: 'desc' },
        take: limit,
        skip: offset,
        include: {
          usuario: { select: { nombre: true, correo: true, rol: true } },
        },
      }),
    ]);

    res.json({
      total,
      limit,
      offset,
      eventos: logs.map((a) => ({
        id_audit: a.id_audit,
        accion: a.accion,
        recurso: a.recurso,
        recurso_id: a.recurso_id,
        usuario: a.usuario
          ? { nombre: a.usuario.nombre, correo: a.usuario.correo, rol: a.usuario.rol }
          : null,
        ip: a.ip,
        request_id: a.request_id,
        detalles: a.detalles,
        creado_en: a.creado_en.toISOString(),
      })),
    });
  } catch (error) {
    next(error);
  }
};
