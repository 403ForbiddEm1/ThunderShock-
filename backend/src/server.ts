// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Backend API Server v2.0                     ║
// ║  PostgreSQL + Prisma ORM + Seguridad + Telemetría Completa  ║
// ╚══════════════════════════════════════════════════════════════╝

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';

import { env } from './config/env';
import prisma from './config/prisma';
import { requestTracingMiddleware } from './telemetry/tracing';
import { logger, httpLoggerMiddleware } from './telemetry/logger';
import { httpMetricsMiddleware } from './telemetry/metrics';
import { apiRateLimiter } from './middlewares/security.middleware';
import { errorHandler } from './middlewares/error.middleware';

// Rutas
import telemetryRoutes from './routes/telemetry.routes';
import authRoutes from './routes/auth.routes';
import homeRoutes from './routes/home.routes';
import esquemaRoutes from './routes/esquema.routes';
import cuadroCargasRoutes from './routes/cuadroCargas.routes';
import historialRoutes from './routes/historial.routes';

// Motor de cálculo diario (cron)
import { iniciarCronMotor, detenerCronMotor } from './utils/cron';

const app = express();

// Ocultar firma de framework y habilitar proxy trust para IPs reales detrás de balanceadores/reverse-proxy
app.disable('x-powered-by');
app.set('trust proxy', 1);

// ─── 1. TRAZABILIDAD Y TELEMETRÍA HTTP ──────────────────────────
app.use(requestTracingMiddleware);
app.use(httpMetricsMiddleware);
app.use(httpLoggerMiddleware);

// ─── 2. CABECERAS DE SEGURIDAD, CORS ESTRICTO Y COMPRESIÓN ──────
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Permitir herramientas CLI/healthchecks sin Origin o dominios en lista blanca
      if (
        !origin ||
        env.corsOriginsList.includes('*') ||
        env.corsOriginsList.includes(origin)
      ) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origen bloqueado por política CORS: ${origin}`));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'traceparent', 'X-Metrics-Token'],
    exposedHeaders: ['X-Request-Id', 'X-Trace-Id', 'traceparent'],
    credentials: true,
    maxAge: 86400,
  })
);

app.use(compression());
app.use(express.json({ limit: '100kb' }));
app.use('/api', apiRateLimiter);

// ─── 3. RUTAS DE LA API ─────────────────────────────────────────
app.use('/api', telemetryRoutes);                   // Health, Ready, Prometheus, Telemetría y Auditoría
app.use('/api/auth', authRoutes);                   // Autenticación + Registro
app.use('/api/esquema', esquemaRoutes);             // Mapa de calor de consumo
app.use('/api/cuadro-cargas', cuadroCargasRoutes);  // CRUD equipos + tarifa
app.use('/api/historial', historialRoutes);         // Historial mensual/diario
app.use('/api', homeRoutes);                        // Dashboard, estado habitaciones y controles

// ─── RUTA BASE (CATÁLOGO DE ENDPOINTS) ──────────────────────────
app.get('/api', (_req, res) => {
  res.json({
    sistema: 'ThunderShock API',
    version: '2.0.0',
    motor_bd: 'PostgreSQL (Prisma ORM · Neon Ready)',
    estado: 'activo',
    endpoints: [
      // Observabilidad y Telemetría
      'GET  /api/health',
      'GET  /api/ready',
      'GET  /api/metrics',
      'GET  /api/telemetry/resumen',
      'GET  /api/telemetry/lecturas',
      'POST /api/telemetry/lecturas',
      'GET  /api/telemetry/auditoria',
      // Auth
      'POST /api/auth/login',
      'POST /api/auth/register',
      'GET  /api/auth/viviendas',
      // Home / Dashboard
      'GET  /api/dashboard',
      'GET  /api/estado-habitaciones',
      'GET  /api/analisis',
      'POST /api/toggle/:habitacionId/:dispositivoId',
      'POST /api/corte-general',
      'POST /api/corte-desbalance',
      // Esquema (mapa de consumo)
      'GET  /api/esquema',
      'GET  /api/esquema/:habitacionId/equipos',
      // Cuadro de Cargas
      'GET  /api/cuadro-cargas',
      'GET  /api/cuadro-cargas/categorias',
      'GET  /api/cuadro-cargas/fases',
      'GET  /api/cuadro-cargas/:habitacionId',
      'POST /api/cuadro-cargas/equipos',
      'PUT  /api/cuadro-cargas/equipos/:id',
      'DELETE /api/cuadro-cargas/equipos/:id',
      'PUT  /api/cuadro-cargas/tarifa',
      // Historial
      'GET  /api/historial?fecha=YYYY-MM',
      'GET  /api/historial/mensual',
      'GET  /api/historial/equipos',
      'GET  /api/historial/dia/:fecha',
      'GET  /api/historial/consumo-diario/:fecha',
      'PUT  /api/historial/consumo-diario/:fecha',
      'POST /api/historial/registro',
      'PUT  /api/historial/registro/:id',
      'DELETE /api/historial/registro/:id',
    ],
  });
});

// ─── MANEJO DE ERRORES 404 Y ERRORES GLOBALES ───────────────────
app.use((_req, res) => {
  res.status(404).json({ mensaje: 'Ruta no encontrada' });
});

app.use(errorHandler);

// ─── INICIAR SERVIDOR Y APAGADO ELEGANTE (GRACEFUL SHUTDOWN) ────
if (require.main === module) {
  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        env: env.NODE_ENV,
        endpoints: {
          api: `http://localhost:${env.PORT}/api`,
          health: `http://localhost:${env.PORT}/api/health`,
          ready: `http://localhost:${env.PORT}/api/ready`,
          metrics: `http://localhost:${env.PORT}/api/metrics`,
        },
      },
      `ThunderShock API v2.0 escuchando en puerto ${env.PORT}`
    );

    iniciarCronMotor();
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Iniciando apagado elegante del servidor...');

    detenerCronMotor();

    server.close(async () => {
      try {
        await prisma.$disconnect();
        logger.info('Conexiones HTTP y pool de Prisma PostgreSQL cerrados correctamente.');
        process.exit(0);
      } catch (err) {
        logger.error({ err }, 'Error al desconectar Prisma durante el apagado');
        process.exit(1);
      }
    });

    // Forzar salida si alguna conexión colgada supera 10 segundos
    setTimeout(() => {
      logger.error('Tiempo de espera de apagado agotado (10s). Forzando cierre.');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
