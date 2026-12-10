// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Validación Estricta de Variables de Entorno ║
// ║  Compatible con PostgreSQL Local y Neon (DATABASE_URL /     ║
// ║  DIRECT_URL / DATABASE_URL_UNPOOLED)                        ║
// ╚══════════════════════════════════════════════════════════════╝

import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Compatibilidad automática con `neon env pull` (que exporta DATABASE_URL_UNPOOLED)
if (!process.env.DIRECT_URL && process.env.DATABASE_URL_UNPOOLED) {
  process.env.DIRECT_URL = process.env.DATABASE_URL_UNPOOLED;
}
if (!process.env.DIRECT_URL && process.env.DATABASE_URL) {
  process.env.DIRECT_URL = process.env.DATABASE_URL;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),

  // PostgreSQL / Neon
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL es obligatoria (ej. postgresql://user:pass@host:5432/db)')
    .refine(
      (url) => url.startsWith('postgresql://') || url.startsWith('postgres://'),
      'DATABASE_URL debe iniciar con postgresql:// o postgres://'
    ),
  DIRECT_URL: z
    .string()
    .optional(),

  // Seguridad & Autenticación
  JWT_SECRET: z
    .string()
    .min(24, 'JWT_SECRET debe tener al menos 24 caracteres por seguridad'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]?$/, 'JWT_EXPIRES_IN debe ser segundos o duración (ej. 24h, 86400)')
    .default('24h'),
  ADMIN_SECRET_KEY: z
    .string()
    .min(8, 'ADMIN_SECRET_KEY debe tener al menos 8 caracteres'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  // Red & Rate Limiting
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:3000'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(15),

  // Telemetría & Observabilidad
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  LOG_PRETTY: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  SLOW_QUERY_THRESHOLD_MS: z.coerce.number().int().positive().default(200),
  METRICS_TOKEN: z.string().optional(),
  OTEL_SERVICE_NAME: z.string().default('thundershock-backend'),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().optional().or(z.literal('')),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Error crítico en variables de entorno (.env):');
  for (const issue of parsed.error.issues) {
    console.error(`   • ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOriginsList: parsed.data.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};
