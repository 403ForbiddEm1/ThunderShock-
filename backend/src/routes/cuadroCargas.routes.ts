// ThunderShock — Rutas del Cuadro de Cargas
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

const router = Router();

router.use(authenticate);

// Consultas
router.get('/', getCuadroCargas);
router.get('/categorias', getCategorias);
router.get('/fases', getFases);
router.get('/:habitacionId', getCuadroCargasHabitacion);

// CRUD Equipos
router.post('/equipos', crearEquipo);
router.put('/equipos/:id', actualizarEquipo);
router.delete('/equipos/:id', eliminarEquipo);

// Tarifa
router.put('/tarifa', actualizarTarifa);

export default router;
