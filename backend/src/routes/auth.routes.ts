// ThunderShock — Rutas de Autenticación (con Rate Limiting + Zod)
import { Router } from 'express';
import { login, register, getViviendas } from '../controllers/auth.controller';
import { authRateLimiter } from '../middlewares/security.middleware';
import { validate } from '../middlewares/validate.middleware';
import { loginSchema, registerSchema } from '../validators/schemas';

const router = Router();

router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post('/register', authRateLimiter, validate(registerSchema), register);
router.get('/viviendas', getViviendas);

export default router;
