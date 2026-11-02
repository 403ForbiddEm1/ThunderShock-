// ThunderShock — Rutas del Esquema (Mapa de Consumo)
import { Router } from 'express';
import { getEsquema, getEquiposHabitacion } from '../controllers/esquema.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', getEsquema);
router.get('/:habitacionId/equipos', getEquiposHabitacion);

export default router;
