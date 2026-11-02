// ThunderShock — Rutas del Home (Dashboard)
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

const router = Router();

// Aplicar middleware de autenticación a todas las rutas de este archivo
router.use(authenticate);

// Consultas
router.get('/dashboard', getDashboard);
router.get('/estado-habitaciones', getEstadoHabitaciones);
router.get('/analisis', getAnalisis);

// Control
router.post('/toggle/:habitacionId/:dispositivoId', toggleDispositivo);
router.post('/corte-general', corteGeneral);
router.post('/corte-desbalance', corteDesbalance);

export default router;
