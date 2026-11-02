// ThunderShock — Rutas del Historial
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

const router = Router();

router.use(authenticate);

// Consultas
router.get('/', getHistorial);
router.get('/mensual', getHistorialMensual);
router.get('/equipos', getEquiposParaRegistro);
router.get('/dia/:fecha', getHistorialDia);
router.get('/consumo-diario/:fecha', getConsumoDiario);

// CRUD Registros
router.post('/registro', crearRegistro);
router.put('/registro/:id', actualizarRegistro);
router.delete('/registro/:id', eliminarRegistro);
router.put('/consumo-diario/:fecha', actualizarConsumoDiario);

export default router;