// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Trazabilidad Distribuida (W3C TraceContext) ║
// ║  Correlación de Request ID, Spans en memoria y exportación  ║
// ║  OTLP HTTP opcional (Grafana Tempo / Jaeger / Datadog)      ║
// ╚══════════════════════════════════════════════════════════════╝

import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

export interface TraceContextData {
  requestId: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  startTimeMs: number;
  startHrTime: bigint;
  method: string;
  path: string;
  ip: string;
  userAgent: string;
  userId?: number;
  userRol?: string;
  viviendaId?: number;
}

export interface RecordedSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: 'SERVER' | 'CLIENT' | 'INTERNAL';
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  durationMs: number;
  status: 'OK' | 'ERROR';
  attributes: Record<string, string | number | boolean>;
}

const traceStorage = new AsyncLocalStorage<TraceContextData>();

// Buffer circular acotado para inspección rápida desde /api/telemetry/resumen
const MAX_RECENT_SPANS = 200;
const recentSpans: RecordedSpan[] = [];

function pushRecentSpan(span: RecordedSpan): void {
  if (recentSpans.length >= MAX_RECENT_SPANS) {
    recentSpans.shift();
  }
  recentSpans.push(span);
}

export function getRecentSpans(limit = 50): RecordedSpan[] {
  return recentSpans.slice(-Math.min(limit, MAX_RECENT_SPANS)).reverse();
}

export function getTraceContext(): TraceContextData | undefined {
  return traceStorage.getStore();
}

export function setTraceUser(userId: number, rol: string, viviendaId?: number): void {
  const store = traceStorage.getStore();
  if (store) {
    store.userId = userId;
    store.userRol = rol;
    if (viviendaId !== undefined) {
      store.viviendaId = viviendaId;
    }
  }
}

function parseTraceparent(header?: string): { traceId: string; parentSpanId?: string } {
  if (header) {
    // Formato W3C: 00-<32hex traceId>-<16hex parentSpanId>-<2hex flags>
    const match = /^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$/i.exec(header.trim());
    if (match && match[1] !== '00000000000000000000000000000000') {
      return { traceId: match[1].toLowerCase(), parentSpanId: match[2].toLowerCase() };
    }
  }
  return { traceId: crypto.randomBytes(16).toString('hex') };
}

function exportSpanToOtlp(span: RecordedSpan): void {
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT) return;

  const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT.replace(/\/$/, '') + '/v1/traces';
  const payload = {
    resourceSpans: [
      {
        resource: {
          attributes: [
            { key: 'service.name', value: { stringValue: env.OTEL_SERVICE_NAME } },
            { key: 'deployment.environment', value: { stringValue: env.NODE_ENV } },
          ],
        },
        scopeSpans: [
          {
            scope: { name: 'thundershock-tracer', version: '2.0.0' },
            spans: [
              {
                traceId: span.traceId,
                spanId: span.spanId,
                parentSpanId: span.parentSpanId,
                name: span.name,
                kind: span.kind === 'SERVER' ? 2 : span.kind === 'CLIENT' ? 3 : 1,
                startTimeUnixNano: span.startTimeUnixNano,
                endTimeUnixNano: span.endTimeUnixNano,
                status: { code: span.status === 'OK' ? 1 : 2 },
                attributes: Object.entries(span.attributes).map(([key, val]) => ({
                  key,
                  value:
                    typeof val === 'number'
                      ? Number.isInteger(val)
                        ? { intValue: String(val) }
                        : { doubleValue: val }
                      : typeof val === 'boolean'
                      ? { boolValue: val }
                      : { stringValue: String(val) },
                })),
              },
            ],
          },
        ],
      },
    ],
  };

  // Envío asíncrono no bloqueante (fire-and-forget con timeout)
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(3000),
  }).catch(() => {
    // No interrumpir tráfico de aplicación si el colector OTLP externo no responde
  });
}

export function recordCustomSpan(params: {
  name: string;
  kind?: 'SERVER' | 'CLIENT' | 'INTERNAL';
  durationMs: number;
  status?: 'OK' | 'ERROR';
  attributes?: Record<string, string | number | boolean>;
}): void {
  const ctx = traceStorage.getStore();
  const traceId = ctx?.traceId || crypto.randomBytes(16).toString('hex');
  const spanId = crypto.randomBytes(8).toString('hex');
  const endNs = BigInt(Date.now()) * 1_000_000n;
  const durationNs = BigInt(Math.max(0, Math.round(params.durationMs * 1_000_000)));
  const startNs = endNs - durationNs;

  const span: RecordedSpan = {
    traceId,
    spanId,
    parentSpanId: ctx?.spanId,
    name: params.name,
    kind: params.kind || 'INTERNAL',
    startTimeUnixNano: startNs.toString(),
    endTimeUnixNano: endNs.toString(),
    durationMs: Number(params.durationMs.toFixed(2)),
    status: params.status || 'OK',
    attributes: params.attributes || {},
  };

  pushRecentSpan(span);
  exportSpanToOtlp(span);
}

export function requestTracingMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incomingReqId = req.header('x-request-id');
  const requestId =
    incomingReqId && /^[\w-]{8,64}$/.test(incomingReqId)
      ? incomingReqId
      : crypto.randomUUID();

  const { traceId, parentSpanId } = parseTraceparent(req.header('traceparent'));
  const spanId = crypto.randomBytes(8).toString('hex');

  const context: TraceContextData = {
    requestId,
    traceId,
    spanId,
    parentSpanId,
    startTimeMs: Date.now(),
    startHrTime: process.hrtime.bigint(),
    method: req.method,
    path: req.originalUrl || req.url,
    ip: (req.ip || req.socket.remoteAddress || 'unknown').replace('::ffff:', ''),
    userAgent: (req.header('user-agent') || 'unknown').slice(0, 250),
  };

  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Trace-Id', traceId);
  res.setHeader('traceparent', `00-${traceId}-${spanId}-01`);

  traceStorage.run(context, () => {
    res.on('finish', () => {
      const durationNs = process.hrtime.bigint() - context.startHrTime;
      const durationMs = Number(durationNs) / 1_000_000;
      const startNs = BigInt(context.startTimeMs) * 1_000_000n;
      const endNs = startNs + durationNs;

      const routePath = req.route?.path
        ? `${req.baseUrl || ''}${req.route.path}`
        : req.path;

      const span: RecordedSpan = {
        traceId: context.traceId,
        spanId: context.spanId,
        parentSpanId: context.parentSpanId,
        name: `${req.method} ${routePath}`,
        kind: 'SERVER',
        startTimeUnixNano: startNs.toString(),
        endTimeUnixNano: endNs.toString(),
        durationMs: Number(durationMs.toFixed(2)),
        status: res.statusCode >= 500 ? 'ERROR' : 'OK',
        attributes: {
          'http.method': req.method,
          'http.route': routePath,
          'http.status_code': res.statusCode,
          'http.request_id': context.requestId,
          'client.address': context.ip,
          ...(context.userId ? { 'enduser.id': context.userId } : {}),
          ...(context.viviendaId ? { 'thundershock.vivienda_id': context.viviendaId } : {}),
        },
      };

      pushRecentSpan(span);
      exportSpanToOtlp(span);
    });

    next();
  });
}
