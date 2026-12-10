# ⚡ ThunderShock v2.0 — Sistema de Monitoreo y Control Eléctrico Residencial

Plataforma integral **Full-Stack** para el monitoreo energético en tiempo real, balanceo de fases bifásicas (`120V / 240V`), control remoto de cargas, análisis matemático de consumo y **telemetría**, construida con **React + TypeScript** en el frontend y **Node.js + Express + Prisma ORM + PostgreSQL (Neon Ready)** en el backend.

---

## Tabla de Contenidos

1. [Características Principales](#-características-principales)
2. [Arquitectura del Sistema](#-arquitectura-del-sistema)
3. [Stack Tecnológico](#-stack-tecnológico)
4. [Estructura del Proyecto](#-estructura-del-proyecto)
5. [Configuración e Instalación](#-configuración-e-instalación)
   - [Conexión con Neon Serverless Postgres](#opción-a-neon-serverless-postgres-nube)
   - [Conexión con PostgreSQL Local](#opción-b-postgresql-local)
6. [Seguridad Implementada](#-seguridad-implementada)
7. [Telemetría, Observabilidad y Auditoría](#-telemetría-observabilidad-y-auditoría)
8. [Catálogo de Endpoints REST](#-catálogo-de-endpoints-rest)
9. [Modelo Matemático Eléctrico](#-modelo-matemático-eléctrico)

---

## 🚀 Características Principales

* **Dashboard Eléctrico en Tiempo Real**: KPIs instantáneos de potencia activa (`kW`), consumo acumulado (`kWh`), costo estimado (`Bs` / `USD` con tasa BCV), detección de hora pico, curva horaria de 24h y recomendaciones automáticas.
* **Control de Cargas y Protección Eléctrica**: Encendido/apagado individual por habitación con registro automático de tiempo activo y energía consumida, **Corte General de Emergencia** y **Corte Automático por Desbalance de Fases** con reconexión temporizada.
* **Mapa Térmico por Habitación (`Esquema`)**: Visualización interactiva del consumo por zona residencial y distribución porcentual.
* **Cuadro de Cargas Bifásico (`Fase A`, `Fase B`, `Fase A+B`)**: Gestión CRUD de equipos eléctricos, cálculo de amperaje por fase, detección de asimetría y actualización de tarifa eléctrica.
* **Historial Energético Mensual y Diario**: Calendario térmico mensual, comparativas semanales, desglose horario por día y motor `cron` automático multi-vivienda (`23:59`).
* **Observabilidad y Telemetría**: Métricas **Prometheus**, logs estructurados JSON con **Pino**, trazabilidad distribuida **W3C TraceContext / OTLP**, ingesta de sensores eléctricos con detección de anomalías y bitácora de auditoría (`audit_logs`).

---

## 🏗️ Arquitectura del Sistema

```text
  Frontend (React 19 + Vite)
  CSP, sesión JWT, carga diferida
            |
            |  HTTPS / JSON  (X-Request-Id)
            v
  Backend (Express + TypeScript)
  Helmet, Rate Limit, Zod, RBAC
       |                |
       v                v
  Caché TTL en      Prisma ORM 6 ----> PostgreSQL / Neon
  memoria           (transacciones)    (URL pooled + directa)
       |                |
       +-------+--------+
               v
  Telemetría: Pino, Prometheus (/api/metrics), OTLP
```

### Modelo Entidad-Relación (PostgreSQL / Prisma)

| Entidad | Relación |
| :--- | :--- |
| `usuarios` | 1 → N `viviendas`, 1 → N `audit_logs` |
| `viviendas` | 1 → N `habitaciones`, `consumo_diario`, `telemetria_lecturas` |
| `habitaciones` | 1 → N `equipos` |
| `categorias` / `fases` | 1 → N `equipos` |
| `equipos` | 1 → N `registros_consumo`, `telemetria_lecturas` |

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.9, Vite 7, Tailwind CSS 3, Framer Motion, Recharts, Radix UI |
| **Backend** | Node.js, Express 4, TypeScript 5.7, Zod 4, Node-Cron |
| **Base de Datos & ORM** | PostgreSQL (Local o **Neon Serverless Postgres**), Prisma ORM 6 (`DATABASE_URL` + `DIRECT_URL`) |
| **Seguridad** | Helmet (CSP), CORS Whitelist, Express Rate Limit (por niveles), JWT (`HS256`), Bcrypt (`cost 12`), Anti-IDOR Multi-Vivienda |
| **Telemetría & APM** | Pino & Pino-HTTP (redacción de secretos), Prom-Client (`Prometheus / OpenMetrics`), W3C `traceparent` + exportador OTLP HTTP |

---

## 📂 Estructura del Proyecto

```text
ThunderShock/
├── backend/
│   ├── prisma/
│   │   ├── migrations/          # Migraciones SQL versionadas para PostgreSQL
│   │   ├── schema.prisma        # Esquema Prisma (Modelos, Índices y Relaciones)
│   │   ├── seed.ts              # Migrador idempotente + hash Bcrypt + sync SERIAL
│   │   └── casa.sql             # Dataset histórico base para el seed inicial
│   ├── src/
│   │   ├── config/              # Validación Zod de variables .env y cliente Prisma instrumentado
│   │   ├── controllers/         # Controladores REST (Auth, Home, Esquema, CuadroCargas, Historial, Telemetría)
│   │   ├── middlewares/         # JWT/RBAC multi-vivienda, Rate Limiters, Validación Zod y Error Handler
│   │   ├── routes/              # Definición de rutas protegidas y públicas
│   │   ├── services/            # Servicios de Auditoría asíncrona y Tarifa cacheada
│   │   ├── telemetry/           # Logger Pino, Métricas Prometheus y Trazabilidad W3C/OTLP
│   │   ├── types/               # Contratos e interfaces TypeScript
│   │   ├── utils/               # Fórmulas eléctricas, Caché TTL, Fechas indexables y Cron diario
│   │   ├── validators/          # Esquemas estrictos Zod para payloads, params y queries
│   │   └── server.ts            # Punto de entrada HTTP + Graceful Shutdown
│   ├── .env.example             # Plantilla de configuración (Local y Neon)
│   └── package.json
├── frontend/
│   ├── public/                  # Logos y activos estáticos
│   ├── src/
│   │   ├── components/          # Layout (Sidebar, RightPanel, LoadingScreen), KPIs, Fondos y UI
│   │   ├── contexts/            # AuthContext (verificación JWT + auto-logout) y ThemeContext
│   │   ├── hooks/               # Sistema de notificaciones (use-toast)
│   │   ├── lib/                 # Utilidades de estilos (cn)
│   │   ├── pages/               # Vistas con Code-Splitting (Home, Esquema, CuadroCargas, Historial, Modelo, Acerca)
│   │   ├── services/            # Cliente HTTP seguro con Timeout, X-Request-Id y sanitización URL
│   │   └── types/               # Tipado del cliente
│   ├── index.html               # Preloader instantáneo + políticas CSP
│   └── vite.config.ts           # Cabeceras HTTP de seguridad y build optimizado
├── .gitignore
├── Diccionario de Datos de Base de Datos.xlsx
├── ThunderShock Modelo E-R.png
└── README.md
```

---

## ⚙️ Configuración e Instalación

### 1. Instalar dependencias

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configurar variables de entorno del Backend

Copia la plantilla `.env.example` a `.env` dentro de `backend/`:

```bash
cd backend
cp .env.example .env
```

#### Opción A: Neon Serverless Postgres (Nube)
El esquema Prisma soporta de fábrica el pooler PgBouncer de Neon (`DATABASE_URL`) junto con la conexión directa para migraciones (`DIRECT_URL` o `DATABASE_URL_UNPOOLED` generada por `neon env pull`):

```env
DATABASE_URL="postgresql://USER:PASSWORD@ep-ejemplo-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&pgbouncer=true&connect_timeout=15"
DIRECT_URL="postgresql://USER:PASSWORD@ep-ejemplo.us-east-2.aws.neon.tech/neondb?sslmode=require"
```

#### Opción B: PostgreSQL Local
```env
DATABASE_URL="postgresql://postgres:TU_PASSWORD@localhost:5432/thundershock?schema=public&connection_limit=15"
DIRECT_URL="postgresql://postgres:TU_PASSWORD@localhost:5432/thundershock?schema=public"
```

### 3. Aplicar migraciones y cargar datos iniciales (`seed`)

```bash
cd backend
npm run db:setup
```
> `npm run db:setup` ejecuta `prisma migrate deploy` y `prisma/seed.ts`, importando catálogos, habitaciones, equipos e historial, hasheando contraseñas con `bcrypt` y sincronizando las secuencias `SERIAL` de PostgreSQL.

### 4. Iniciar en desarrollo

```bash
# Terminal 1 — Backend (http://localhost:3001)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

---

## 🔐 Seguridad Implementada

* **Autenticación y Sesión**:
  * Contraseñas hasheadas con `bcrypt` (`cost 12`) y migración transparente de claves legacy.
  * Comparación en tiempo constante (`crypto.timingSafeEqual`) para claves administrativas (`ADMIN_SECRET_KEY` validada desde `.env`).
  * En el frontend, el token vive en `sessionStorage`, los *claims* y el rol se reconstruyen directamente desde el JWT firmado (impidiendo escalada de privilegios editando `localStorage`), con **cierre automático al expirar `exp`**, **timeout de inactividad de 30 min** y expulsión inmediata ante respuestas `401`.
* **Autorización Multi-Vivienda (Anti-IDOR) y RBAC**:
  * Cada consulta y operación CRUD verifica que la habitación, equipo o registro pertenezca a la `vivienda` del usuario autenticado.
  * Rutas sensibles como `/api/telemetry/auditoria` exigen rol `admin`.
* **Blindaje HTTP**:
  * `helmet` + `Content-Security-Policy` en backend y frontend, sourcemaps desactivados en producción, límite de payload JSON (`100kb`), validación Zod en todas las entradas y *rate limiting* diferenciado para login, actuadores eléctricos y API general.

---

## 📊 Telemetría, Observabilidad y Auditoría

| Endpoint | Acceso | Descripción |
| :--- | :--- | :--- |
| `GET /api/health` | Público | *Liveness probe* (estado del proceso, versión, `uptime_seconds`). |
| `GET /api/ready` | Público | *Readiness probe* (ejecuta `SELECT 1` en PostgreSQL/Neon y reporta latencia en `ms`). |
| `GET /api/metrics` | Admin JWT o `X-Metrics-Token` | Métricas **Prometheus**: latencia HTTP (`p50/p95/p99`), duración SQL de Prisma, *slow queries*, CPU/Heap/GC, aciertos de caché, potencia activa (`kW`), desbalance (`%`), cortes y anomalías eléctricas. |
| `GET /api/telemetry/resumen` | JWT | Snapshot JSON de memoria/runtime, salud de BD, últimas 25 trazas W3C y anomalías eléctricas de las últimas 24h. |
| `POST /api/telemetry/lecturas` | JWT | Ingesta de sensores eléctricos (`voltaje_v`, `corriente_a`, `potencia_w`, `factor_potencia`, `frecuencia_hz`, `temperatura_c`, `desbalance_pct`) con detección automática de anomalías. |
| `GET /api/telemetry/lecturas` | JWT | Consulta paginada de lecturas (`?limit=50&offset=0&solo_anomalias=true`). |
| `GET /api/telemetry/auditoria` | Solo Admin | Bitácora paginada de eventos críticos (`audit_logs`) con usuario, IP y `request_id`. |

---

## 📡 Catálogo de Endpoints REST

* **Autenticación**: `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/viviendas`
* **Dashboard y Control**: `GET /api/dashboard`, `GET /api/estado-habitaciones`, `GET /api/analisis`, `POST /api/toggle/:habitacionId/:dispositivoId`, `POST /api/corte-general`, `POST /api/corte-desbalance`
* **Esquema**: `GET /api/esquema`, `GET /api/esquema/:habitacionId/equipos`
* **Cuadro de Cargas**: `GET /api/cuadro-cargas`, `GET /api/cuadro-cargas/categorias`, `GET /api/cuadro-cargas/fases`, `GET /api/cuadro-cargas/:habitacionId`, `POST /api/cuadro-cargas/equipos`, `PUT /api/cuadro-cargas/equipos/:id`, `DELETE /api/cuadro-cargas/equipos/:id`, `PUT /api/cuadro-cargas/tarifa`
* **Historial**: `GET /api/historial?fecha=YYYY-MM`, `GET /api/historial/mensual`, `GET /api/historial/equipos`, `GET /api/historial/dia/:fecha`, `GET /api/historial/consumo-diario/:fecha`, `PUT /api/historial/consumo-diario/:fecha`, `POST /api/historial/registro`, `PUT /api/historial/registro/:id`, `DELETE /api/historial/registro/:id`

---

## 📐 Modelo Matemático Eléctrico

El motor de cálculo en `backend/src/utils/calculosElectricos.ts` implementa:

* **Potencia Activa**: $P = V \times I$
* **Energía Consumida**: $E_{\text{kWh}} = \frac{P \times t}{1000}$
* **Costo Energético**: $C = E_{\text{kWh}} \times \text{Tarifa}$
* **Desbalance de Fases**: $\Delta F = \frac{|F_A - F_B|}{F_A + F_B} \times 100\%$
* **Factor de Carga**: $FC = \frac{P_{\text{promedio}}}{P_{\text{máx}}}$
* **Clasificación Estadística Horaria (Z-Score)**: $Z = \frac{x - \mu}{\sigma}$ (`VERDE` si $Z \le 1$, `AMARILLO` si $1 < Z \le 2$, `ROJO` si $Z > 2$)
