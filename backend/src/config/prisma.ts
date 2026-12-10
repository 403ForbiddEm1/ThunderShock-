// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Cliente Prisma PostgreSQL con Telemetría     ║
// ║  Singleton + métricas de latencia SQL + detector slow-query  ║
// ╚══════════════════════════════════════════════════════════════╝

import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { logger } from '../telemetry/logger';
import {
  dbQueryDurationSeconds,
  dbSlowQueriesTotal,
  dbErrorsTotal,
  recordDbQueryStat,
} from '../telemetry/metrics';
import { recordCustomSpan } from '../telemetry/tracing';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function extractSqlOperation(query: string): string {
  const firstWord = query.trim().split(/\s+/)[0]?.toUpperCase() || 'OTHER';
  if (['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'BEGIN', 'COMMIT', 'ROLLBACK'].includes(firstWord)) {
    return firstWord;
  }
  return 'OTHER';
}

function createPrismaClient(): PrismaClient {
  const client = new PrismaClient({
    log: [
      { emit: 'event', level: 'query' },
      { emit: 'event', level: 'warn' },
      { emit: 'event', level: 'error' },
    ],
  });

  client.$on('query', (event) => {
    const operation = extractSqlOperation(event.query);
    const durationSec = event.duration / 1000;
    const isSlow = event.duration >= env.SLOW_QUERY_THRESHOLD_MS;

    dbQueryDurationSeconds.observe({ operation }, durationSec);
    recordDbQueryStat(isSlow);

    recordCustomSpan({
      name: `db.sql.${operation.toLowerCase()}`,
      kind: 'CLIENT',
      durationMs: event.duration,
      status: 'OK',
      attributes: {
        'db.system': 'postgresql',
        'db.operation': operation,
        'db.slow': isSlow,
      },
    });

    if (isSlow) {
      dbSlowQueriesTotal.inc();
      logger.warn(
        {
          durationMs: event.duration,
          operation,
          query: event.query.slice(0, 300),
        },
        'Consulta SQL lenta detectada en PostgreSQL'
      );
    } else if (env.LOG_LEVEL === 'trace') {
      logger.trace({ durationMs: event.duration, operation }, 'SQL query');
    }
  });

  client.$on('warn', (event) => {
    logger.warn({ target: event.target }, `Prisma warning: ${event.message}`);
  });

  client.$on('error', (event) => {
    dbErrorsTotal.inc({ code: 'PRISMA_CLIENT_ERROR' });
    logger.error({ target: event.target }, `Prisma error: ${event.message}`);
  });

  return client;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  latencyMs: number;
  error?: string;
}> {
  const start = process.hrtime.bigint();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    return {
      connected: true,
      latencyMs: Number(latencyMs.toFixed(2)),
    };
  } catch (err) {
    const latencyMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    return {
      connected: false,
      latencyMs: Number(latencyMs.toFixed(2)),
      error: err instanceof Error ? err.message.split('\n')[0] : 'Database unreachable',
    };
  }
}

export default prisma;
