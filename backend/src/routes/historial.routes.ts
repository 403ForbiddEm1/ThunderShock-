// ThunderShock — Rutas del Historial (con Validación Zod)
import { Router } from 'express';
import {
  getHistorial,
  getHistorialMensual,
  getHistorialDia,
  crearRegistro,
  actualizarRegistro,
  eliminarRegistro,
  getEquiposParaRegistro,
  getConsumoDiario,
  actualizarConsumoDiario,
} from '../controllers/historial.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  historialMesQuerySchema,
  fechaParamSchema,
  idParamSchema,
  crearRegistroSchema,
  actualizarRegistroSchema,
  actualizarConsumoDiarioSchema,
} from '../validators/schemas';

const router = Router();

router.use(authenticate);

// Consultas
router.get('/', validate(historialMesQuerySchema, 'query'), getHistorial);
router.get('/mensual', getHistorialMensual);
router.get('/equipos', getEquiposParaRegistro);
router.get('/dia/:fecha', validate(fechaParamSchema, 'params'), getHistorialDia);
router.get(
  '/consumo-diario/:fecha',
  validate(fechaParamSchema, 'params'),
  getConsumoDiario
);

// CRUD Registros
router.post('/registro', validate(crearRegistroSchema), crearRegistro);
router.put(
  '/registro/:id',
  validate(idParamSchema, 'params'),
  validate(actualizarRegistroSchema),
  actualizarRegistro
);
router.delete('/registro/:id', validate(idParamSchema, 'params'), eliminarRegistro);
router.put(
  '/consumo-diario/:fecha',
  validate(fechaParamSchema, 'params'),
  validate(actualizarConsumoDiarioSchema),
  actualizarConsumoDiario
);

export default router;
