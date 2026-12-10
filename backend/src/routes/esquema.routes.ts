// ThunderShock — Rutas del Esquema (Mapa de Consumo)
import { Router } from 'express';
import { getEsquema, getEquiposHabitacion } from '../controllers/esquema.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { habitacionParamSchema } from '../validators/schemas';

const router = Router();

router.use(authenticate);

router.get('/', getEsquema);
router.get(
  '/:habitacionId/equipos',
  validate(habitacionParamSchema, 'params'),
  getEquiposHabitacion
);

export default router;
