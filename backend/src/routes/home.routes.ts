// ThunderShock — Rutas del Home (Dashboard y Control Eléctrico)
import { Router } from 'express';
import {
  getDashboard,
  getEstadoHabitaciones,
  getAnalisis,
  toggleDispositivo,
  corteGeneral,
  corteDesbalance,
} from '../controllers/home.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { controlRateLimiter } from '../middlewares/security.middleware';
import { validate } from '../middlewares/validate.middleware';
import { toggleParamsSchema } from '../validators/schemas';

const router = Router();

// Consultas (autenticadas por ruta para no interceptar rutas ajenas bajo /api)
router.get('/dashboard', authenticate, getDashboard);
router.get('/estado-habitaciones', authenticate, getEstadoHabitaciones);
router.get('/analisis', authenticate, getAnalisis);

// Control con protección de frecuencia y validación de parámetros
router.post(
  '/toggle/:habitacionId/:dispositivoId',
  authenticate,
  controlRateLimiter,
  validate(toggleParamsSchema, 'params'),
  toggleDispositivo
);
router.post('/corte-general', authenticate, controlRateLimiter, corteGeneral);
router.post('/corte-desbalance', authenticate, controlRateLimiter, corteDesbalance);

export default router;
