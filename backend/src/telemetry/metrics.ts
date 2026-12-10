// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Métricas Prometheus & Telemetría Eléctrica  ║
// ║  Métricas HTTP, Base de Datos, Auth, Caché, Cron y Energía  ║
// ╚══════════════════════════════════════════════════════════════╝

import client from 'prom-client';
import type { Request, Response, NextFunction } from 'express';

export const metricsRegistry = new client.Registry();

metricsRegistry.setDefaultLabels({
  app: 'thundershock-backend',
});

// Métricas de runtime Node.js (CPU, Event Loop Lag, Heap, GC)
client.collectDefaultMetrics({
  register: metricsRegistry,
  prefix: 'thundershock_node_',
});

// ─── MÉTRICAS HTTP ──────────────────────────────────────────────
export const httpRequestsTotal = new client.Counter({
  name: 'thundershock_http_requests_total',
  help: 'Total de peticiones HTTP procesadas',
  labelNames: ['method', 'route', 'status_code'] as const,
  registers: [metricsRegistry],
});

export const httpRequestDurationSeconds = new client.Histogram({
  name: 'thundershock_http_request_duration_seconds',
  help: 'Latencia de peticiones HTTP en segundos',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [metricsRegistry],
});

export const httpRequestsInFlight = new client.Gauge({
  name: 'thundershock_http_requests_in_flight',
  help: 'Peticiones HTTP activas simultáneamente',
  registers: [metricsRegistry],
});

// ─── MÉTRICAS DE BASE DE DATOS (PRISMA / POSTGRES) ──────────────
export const dbQueryDurationSeconds = new client.Histogram({
  name: 'thundershock_db_query_duration_seconds',
  help: 'Duración de consultas SQL ejecutadas por Prisma en segundos',
  labelNames: ['operation'] as const,
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.2, 0.5, 1, 3],
  registers: [metricsRegistry],
});

export const dbSlowQueriesTotal = new client.Counter({
  name: 'thundershock_db_slow_queries_total',
  help: 'Total de consultas SQL que superaron el umbral de lentitud',
  registers: [metricsRegistry],
});

export const dbErrorsTotal = new client.Counter({
  name: 'thundershock_db_errors_total',
  help: 'Errores reportados por Prisma o PostgreSQL',
  labelNames: ['code'] as const,
  registers: [metricsRegistry],
});

// ─── MÉTRICAS DE SEGURIDAD & AUTENTICACIÓN ──────────────────────
export const authEventsTotal = new client.Counter({
  name: 'thundershock_auth_events_total',
  help: 'Eventos de seguridad y autenticación',
  labelNames: ['event'] as const,
  registers: [metricsRegistry],
});

// ─── MÉTRICAS DE CACHÉ (OPTIMIZACIÓN DE EGRESS NEON) ────────────
export const cacheOperationsTotal = new client.Counter({
  name: 'thundershock_cache_operations_total',
  help: 'Operaciones en caché de lecturas calientes (hits vs misses)',
  labelNames: ['cache', 'result'] as const,
  registers: [metricsRegistry],
});

// ─── MÉTRICAS DE TELEMETRÍA ELÉCTRICA DEL DOMINIO ───────────────
export const electricalActivePowerKw = new client.Gauge({
  name: 'thundershock_electrical_active_power_kw',
  help: 'Potencia eléctrica activa instantánea por vivienda (kW)',
  labelNames: ['vivienda_id'] as const,
  registers: [metricsRegistry],
});

export const electricalActiveDevices = new client.Gauge({
  name: 'thundershock_electrical_active_devices',
  help: 'Cantidad de equipos encendidos actualmente por vivienda',
  labelNames: ['vivienda_id'] as const,
  registers: [metricsRegistry],
});

export const electricalPhaseImbalancePct = new client.Gauge({
  name: 'thundershock_electrical_phase_imbalance_percent',
  help: 'Porcentaje de desbalance entre Fase A y Fase B por vivienda',
  labelNames: ['vivienda_id'] as const,
  registers: [metricsRegistry],
});

export const electricalCutoffsTotal = new client.Counter({
  name: 'thundershock_electrical_cutoffs_total',
  help: 'Cortes eléctricos ejecutados (general o por desbalance)',
  labelNames: ['tipo', 'vivienda_id'] as const,
  registers: [metricsRegistry],
});

export const electricalAnomaliesTotal = new client.Counter({
  name: 'thundershock_electrical_anomalies_total',
  help: 'Anomalías eléctricas detectadas en lecturas de telemetría',
  labelNames: ['tipo', 'vivienda_id'] as const,
  registers: [metricsRegistry],
});

// ─── MÉTRICAS DEL MOTOR CRON DIARIO ─────────────────────────────
export const cronRunsTotal = new client.Counter({
  name: 'thundershock_cron_runs_total',
  help: 'Ejecuciones del motor diario de cálculo energético',
  labelNames: ['status'] as const,
  registers: [metricsRegistry],
});

export const cronDurationSeconds = new client.Histogram({
  name: 'thundershock_cron_duration_seconds',
  help: 'Duración de ejecución del motor diario en segundos',
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 15],
  registers: [metricsRegistry],
});

// Estadísticas rápidas en memoria para el endpoint JSON /api/telemetry/resumen
const runtimeStats = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  totalErrors5xx: 0,
  totalErrors4xx: 0,
  totalDbQueries: 0,
  totalSlowQueries: 0,
};

export function recordDbQueryStat(isSlow: boolean): void {
  runtimeStats.totalDbQueries++;
  if (isSlow) runtimeStats.totalSlowQueries++;
}

export function getRuntimeStatsSnapshot() {
  const mem = process.memoryUsage();
  return {
    ...runtimeStats,
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: {
      rss: Number((mem.rss / 1024 / 1024).toFixed(2)),
      heapUsed: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
      heapTotal: Number((mem.heapTotal / 1024 / 1024).toFixed(2)),
    },
    nodeVersion: process.version,
  };
}

export function httpMetricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (req.path === '/api/metrics') {
    next();
    return;
  }

  httpRequestsInFlight.inc();
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    httpRequestsInFlight.dec();
    const durationSeconds = Number(process.hrtime.bigint() - start) / 1_000_000_000;

    const normalizedRoute = req.route?.path
      ? `${req.baseUrl || ''}${req.route.path}`
      : res.statusCode === 404
      ? 'NOT_FOUND'
      : req.path;

    const statusStr = String(res.statusCode);
    httpRequestsTotal.inc({ method: req.method, route: normalizedRoute, status_code: statusStr });
    httpRequestDurationSeconds.observe(
      { method: req.method, route: normalizedRoute, status_code: statusStr },
      durationSeconds
    );

    runtimeStats.totalRequests++;
    if (res.statusCode >= 500) runtimeStats.totalErrors5xx++;
    else if (res.statusCode >= 400) runtimeStats.totalErrors4xx++;
  });

  next();
}

export function updateElectricalTelemetryGauges(params: {
  viviendaId: number;
  activePowerKw: number;
  activeDevices: number;
  imbalancePct: number;
}): void {
  const viv = String(params.viviendaId);
  electricalActivePowerKw.set({ vivienda_id: viv }, params.activePowerKw);
  electricalActiveDevices.set({ vivienda_id: viv }, params.activeDevices);
  electricalPhaseImbalancePct.set({ vivienda_id: viv }, params.imbalancePct);
}
