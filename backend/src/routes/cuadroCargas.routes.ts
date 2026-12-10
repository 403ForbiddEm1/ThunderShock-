// ThunderShock — Rutas del Cuadro de Cargas (con Validación Zod)
import { Router } from 'express';
import {
  getCuadroCargas,
  getCuadroCargasHabitacion,
  crearEquipo,
  actualizarEquipo,
  eliminarEquipo,
  actualizarTarifa,
  getCategorias,
  getFases,
} from '../controllers/cuadroCargas.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  crearEquipoSchema,
  actualizarEquipoSchema,
  actualizarTarifaSchema,
  habitacionParamSchema,
  idParamSchema,
} from '../validators/schemas';

const router = Router();

router.use(authenticate);

// Consultas
router.get('/', getCuadroCargas);
router.get('/categorias', getCategorias);
router.get('/fases', getFases);
router.get(
  '/:habitacionId',
  validate(habitacionParamSchema, 'params'),
  getCuadroCargasHabitacion
);

// CRUD Equipos
router.post('/equipos', validate(crearEquipoSchema), crearEquipo);
router.put(
  '/equipos/:id',
  validate(idParamSchema, 'params'),
  validate(actualizarEquipoSchema),
  actualizarEquipo
);
router.delete('/equipos/:id', validate(idParamSchema, 'params'), eliminarEquipo);

// Tarifa
router.put('/tarifa', validate(actualizarTarifaSchema), actualizarTarifa);

export default router;
