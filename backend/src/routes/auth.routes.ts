// ThunderShock — Rutas de Autenticación
import { Router } from 'express';
import { login, register, getViviendas } from '../controllers/auth.controller';

const router = Router();

router.post('/login', login);
router.post('/register', register);
router.get('/viviendas', getViviendas);

export default router;
