// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Rutas de Telemetría, Salud y Auditoría       ║
// ╚══════════════════════════════════════════════════════════════╝

import { Router } from 'express';
import {
  getHealth,
  getReadiness,
  getPrometheusMetrics,
  getTelemetryResumen,
  registrarLecturaTelemetria,
  listarLecturasTelemetria,
  listarAuditoria,
} from '../controllers/telemetry.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  telemetriaLecturaSchema,
  paginacionQuerySchema,
} from '../validators/schemas';

const router = Router();

// Probes de infraestructura y scrape Prometheus
router.get('/health', getHealth);
router.get('/ready', getReadiness);
router.get('/metrics', getPrometheusMetrics);

// Endpoints autenticados de telemetría operativa y eléctrica
router.get('/telemetry/resumen', authenticate, getTelemetryResumen);
router.get(
  '/telemetry/lecturas',
  authenticate,
  validate(paginacionQuerySchema, 'query'),
  listarLecturasTelemetria
);
router.post(
  '/telemetry/lecturas',
  authenticate,
  validate(telemetriaLecturaSchema),
  registrarLecturaTelemetria
);

// Registro de auditoría de seguridad (restringido a administradores)
router.get(
  '/telemetry/auditoria',
  authenticate,
  requireRole('admin'),
  validate(paginacionQuerySchema, 'query'),
  listarAuditoria
);

export default router;
