// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Backend API Server                         ║
// ║  Sistema de Monitoreo Eléctrico Residencial                ║
// ╚══════════════════════════════════════════════════════════════╝

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Cargar variables de entorno
dotenv.config();

// Importar rutas
import authRoutes from './routes/auth.routes';
import homeRoutes from './routes/home.routes';
import esquemaRoutes from './routes/esquema.routes';
import cuadroCargasRoutes from './routes/cuadroCargas.routes';
import historialRoutes from './routes/historial.routes';

// Motor de cálculo diario (cron)
import { iniciarCronMotor } from './utils/cron';

const app = express();
const PORT = process.env.PORT || 3001;

// ─── MIDDLEWARE ─────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── RUTAS ──────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api', homeRoutes);               // Home (dashboard, toggles, corte)
app.use('/api/esquema', esquemaRoutes);    // Mapa de consumo
app.use('/api/cuadro-cargas', cuadroCargasRoutes); // CRUD equipos + tarifa
app.use('/api/historial', historialRoutes); // Historial y registros

// ─── RUTA BASE (información) ────────────────────────────────────
app.get('/api', (_req, res) => {
  res.json({
    sistema: 'ThunderShock API',
    version: '1.0.0',
    estado: 'activo',
    endpoints: [
      // Auth
      'POST /api/auth/login',
      'POST /api/auth/register',
      'GET  /api/auth/viviendas',
      // Home / Dashboard
      'GET  /api/dashboard',
      'GET  /api/estado-habitaciones',
      'GET  /api/analisis',
      'POST /api/toggle/:habitacionId/:dispositivoId',
      'POST /api/corte-general',
      'POST /api/corte-desbalance',
      // Esquema (mapa de consumo)
      'GET  /api/esquema',
      'GET  /api/esquema/:habitacionId/equipos',
      // Cuadro de Cargas
      'GET  /api/cuadro-cargas',
      'GET  /api/cuadro-cargas/categorias',
      'GET  /api/cuadro-cargas/fases',
      'GET  /api/cuadro-cargas/:habitacionId',
      'POST /api/cuadro-cargas/equipos',
      'PUT  /api/cuadro-cargas/equipos/:id',
      'DELETE /api/cuadro-cargas/equipos/:id',
      'PUT  /api/cuadro-cargas/tarifa',
      // Historial
      'GET  /api/historial?fecha=YYYY-MM',
      'GET  /api/historial/mensual',
      'GET  /api/historial/equipos',
      'GET  /api/historial/dia/:fecha',
      'POST /api/historial/registro',
      'PUT  /api/historial/registro/:id',
      'DELETE /api/historial/registro/:id',
    ],
  });
});

// ─── MANEJO DE ERRORES 404 (rutas no encontradas) ───────────────
app.use((_req, res) => {
  res.status(404).json({ mensaje: 'Ruta no encontrada' });
});

// ─── INICIAR SERVIDOR ───────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('═══════════════════════════════════════════════');
  console.log(`  ThunderShock API corriendo en puerto ${PORT}`);
  console.log(`  http://localhost:${PORT}/api`);
  console.log('═══════════════════════════════════════════════');
  console.log('');

  // Iniciar motor de cálculo diario (se ejecuta a las 23:59)
  iniciarCronMotor();
});

export default app;