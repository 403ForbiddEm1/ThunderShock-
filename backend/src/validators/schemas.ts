// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Esquemas de Validación de Entrada (Zod)      ║
// ║  Previene inyección de datos corruptos, DoS y tipos inválidos║
// ╚══════════════════════════════════════════════════════════════╝

import { z } from 'zod';

// ─── PARÁMETROS Y QUERIES COMUNES ───────────────────────────────
export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('El ID debe ser un entero positivo'),
});

export const habitacionParamSchema = z.object({
  habitacionId: z.coerce.number().int().positive('habitacionId inválido'),
});

export const toggleParamsSchema = z.object({
  habitacionId: z.coerce.number().int().positive('habitacionId inválido'),
  dispositivoId: z.coerce.number().int().positive('dispositivoId inválido'),
});

export const fechaParamSchema = z.object({
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD'),
});

export const historialMesQuerySchema = z.object({
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'El parámetro fecha debe tener el formato YYYY-MM')
    .optional(),
});

// ─── AUTENTICACIÓN ──────────────────────────────────────────────
export const loginSchema = z.object({
  usuario: z.string().trim().min(1, 'Usuario o correo es requerido').max(100),
  contraseña: z.string().min(1, 'La contraseña es requerida').max(128),
  rol: z.enum(['admin', 'usuario']).optional(),
});

export const registerSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(60),
  correo: z.string().trim().email('Formato de correo inválido').max(100).transform((v) => v.toLowerCase()),
  contraseña: z
    .string()
    .min(6, 'La contraseña debe tener al menos 6 caracteres')
    .max(128, 'La contraseña excede el límite permitido'),
  rol: z.enum(['admin', 'usuario']),
  clave_secreta: z.string().max(128).optional(),
  id_vivienda: z.coerce.number().int().positive().optional(),
});

// ─── CUADRO DE CARGAS (EQUIPOS Y TARIFA) ────────────────────────
export const crearEquipoSchema = z.object({
  nombre_equipo: z.string().trim().min(1, 'El nombre del equipo es obligatorio').max(100),
  potencia_w: z.coerce.number().int().min(1, 'La potencia (W) debe ser mayor a 0').max(100000),
  voltaje: z.coerce.number().int().min(12, 'Voltaje inválido').max(1000),
  corriente_a: z.coerce.number().positive('La corriente (A) debe ser mayor a 0').max(1000),
  referencia: z.string().trim().max(120).nullable().optional(),
  id_categoria: z.coerce.number().int().positive('Categoría inválida'),
  id_habitacion: z.coerce.number().int().positive('Habitación inválida'),
  id_fase: z.coerce.number().int().positive('Fase inválida'),
});

export const actualizarEquipoSchema = z.object({
  nombre_equipo: z.string().trim().min(1).max(100).optional(),
  potencia_w: z.coerce.number().int().min(1).max(100000).optional(),
  voltaje: z.coerce.number().int().min(12).max(1000).optional(),
  corriente_a: z.coerce.number().positive().max(1000).optional(),
  referencia: z.string().trim().max(120).nullable().optional(),
  id_categoria: z.coerce.number().int().positive().optional(),
  id_fase: z.coerce.number().int().positive().optional(),
});

export const actualizarTarifaSchema = z.object({
  tarifa_bs_kwh: z.coerce.number().positive('La tarifa debe ser mayor a 0').max(1000000),
  tasa_dolar: z.coerce.number().positive('La tasa de dólar debe ser mayor a 0').max(1000000).nullable().optional(),
});

// ─── HISTORIAL Y CONSUMO DIARIO ─────────────────────────────────
export const crearRegistroSchema = z.object({
  id_equipo: z.coerce.number().int().positive('id_equipo inválido'),
  fecha: z.string().min(10, 'Fecha inválida'),
  hora_inicio: z.string().min(4, 'hora_inicio inválida'),
  hora_fin: z.string().min(4, 'hora_fin inválida'),
  minutos_activo: z.string().max(15).optional(),
  consumo_kwh: z.coerce.number().min(0, 'consumo_kwh no puede ser negativo').max(100000),
});

export const actualizarRegistroSchema = z.object({
  id_equipo: z.coerce.number().int().positive().optional(),
  fecha: z.string().min(10).optional(),
  hora_inicio: z.string().min(4).optional(),
  hora_fin: z.string().min(4).optional(),
  minutos_activo: z.string().max(15).optional(),
  consumo_kwh: z.coerce.number().min(0).max(100000).optional(),
});

export const actualizarConsumoDiarioSchema = z.object({
  total_kwh: z.coerce.number().min(0).max(1000000).optional(),
  tarifa_bs: z.coerce.number().positive().max(1000000).optional(),
  tasa_dolar: z.coerce.number().positive().max(1000000).nullable().optional(),
  categoria_mayor_consumo: z.string().trim().max(50).optional(),
  equipo_mayor_consumo: z.string().trim().max(100).optional(),
});

// ─── TELEMETRÍA ELÉCTRICA / SENSORES IoT ────────────────────────
export const telemetriaLecturaSchema = z.object({
  id_equipo: z.coerce.number().int().positive().nullable().optional(),
  voltaje_v: z.coerce.number().min(0).max(1000),
  corriente_a: z.coerce.number().min(0).max(2000),
  potencia_w: z.coerce.number().min(0).max(500000).optional(),
  factor_potencia: z.coerce.number().min(0).max(1).nullable().optional(),
  frecuencia_hz: z.coerce.number().min(40).max(70).nullable().optional(),
  temperatura_c: z.coerce.number().min(-40).max(150).nullable().optional(),
  desbalance_pct: z.coerce.number().min(0).max(100).nullable().optional(),
});

export const paginacionQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  solo_anomalias: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
});
