# ThunderShock Backend v2.0 — PostgreSQL + Prisma + Seguridad + Telemetría

Backend de monitoreo y control eléctrico residencial migrado de MySQL crudo a **PostgreSQL con Prisma ORM**, preparado para conectarse tanto a **PostgreSQL local** como a **Neon Serverless Postgres**.

---

## 1. Cómo conectar tu Base de Datos

### Opción A: Conectar a Neon Serverless Postgres (cuando estés listo)

El proyecto ya incluye soporte nativo para el modelo de doble conexión de Neon (**PgBouncer Pooled** + **Direct Unpooled**) y es compatible con `neon env pull`:

1. En `backend/.env`, reemplaza `DATABASE_URL` y `DIRECT_URL` (o ejecuta `neon env pull` dentro de `backend/`):
   ```env
   # Tráfico de la API (con -pooler)
   DATABASE_URL="postgresql://USER:PASSWORD@ep-xxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require&pgbouncer=true&connect_timeout=15"
   # Migraciones de Prisma (sin -pooler)
   DIRECT_URL="postgresql://USER:PASSWORD@ep-xxx.REGION.aws.neon.tech/neondb?sslmode=require"
   ```
2. Aplica la migración inicial e importa todos los datos históricos de `database/casa.sql` (hasheando contraseñas automáticamente con `bcrypt`):
   ```bash
   cd backend
   npm run db:setup
   ```

### Opción B: Conectar a PostgreSQL Local (`postgresql-x64-18`)

1. Inicia el servicio de PostgreSQL en Windows y crea la base de datos `thundershock`.
2. Ajusta usuario/contraseña en `backend/.env`:
   ```env
   DATABASE_URL="postgresql://postgres:TU_PASSWORD@localhost:5432/thundershock?schema=public&connection_limit=15"
   DIRECT_URL="postgresql://postgres:TU_PASSWORD@localhost:5432/thundershock?schema=public"
   ```
3. Ejecuta migración + seed:
   ```bash
   cd backend
   npm run db:setup
   ```

---

## 2. Scripts Disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor en modo desarrollo con recarga en caliente (`tsx watch`) |
| `npm run build` | Genera el cliente Prisma y compila TypeScript a `dist/` |
| `npm start` | Ejecuta la versión compilada de producción (`node dist/server.js`) |
| `npm run prisma:validate` | Valida `prisma/schema.prisma` |
| `npm run prisma:generate` | Genera el cliente tipado `@prisma/client` |
| `npm run prisma:deploy` | Aplica las migraciones SQL de `prisma/migrations/` en PostgreSQL/Neon |
| `npm run prisma:seed` | Importa `database/casa.sql`, deduplica `consumo_diario`, hashea contraseñas y sincroniza secuencias `SERIAL` |
| `npm run db:setup` | Ejecuta `prisma migrate deploy` + `prisma/seed.ts` en un solo paso |

---

## 3. Nuevos Endpoints de Telemetría, Salud y Auditoría

| Método y Ruta | Acceso | Propósito |
| :--- | :--- | :--- |
| `GET /api/health` | Público | Liveness probe (uptime, versión, entorno) |
| `GET /api/ready` | Público | Readiness probe (verifica `SELECT 1` y latencia en ms hacia PostgreSQL/Neon) |
| `GET /api/metrics` | Admin JWT o `X-Metrics-Token` (abierto en dev) | Métricas en formato **Prometheus / OpenMetrics** (HTTP p50/p95/p99, SQL Prisma, slow queries, CPU/Heap/GC, caché, potencia activa, desbalance de fases, cortes y anomalías) |
| `GET /api/telemetry/resumen` | JWT | Snapshot JSON con estadísticas de runtime, salud de BD, trazas recientes W3C y lecturas/anomalías eléctricas de las últimas 24h |
| `POST /api/telemetry/lecturas` | JWT | Ingesta de lecturas de sensores eléctricos (voltaje, corriente, potencia, factor de potencia, frecuencia, temperatura, desbalance) con detección automática de anomalías |
| `GET /api/telemetry/lecturas` | JWT | Historial paginado de lecturas de telemetría eléctrica (`?limit=50&offset=0&solo_anomalias=true`) |
| `GET /api/telemetry/auditoria` | Solo Admin JWT | Bitácora paginada de eventos de seguridad y control (`audit_logs`: logins, fallos, cortes generales, cambios de tarifa y CRUD) |
