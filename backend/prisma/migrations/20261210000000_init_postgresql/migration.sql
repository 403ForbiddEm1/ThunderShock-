-- CreateEnum
CREATE TYPE "rol_usuario" AS ENUM ('admin', 'usuario');

-- CreateTable
CREATE TABLE "usuarios" (
    "id_usuario" SERIAL NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "correo" VARCHAR(100) NOT NULL,
    "contraseña" VARCHAR(255) NOT NULL,
    "rol" "rol_usuario" NOT NULL DEFAULT 'usuario',
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "viviendas" (
    "id_vivienda" SERIAL NOT NULL,
    "nombre_vivienda" VARCHAR(60) NOT NULL,
    "direccion" VARCHAR(150),
    "ciudad" VARCHAR(60) NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "viviendas_pkey" PRIMARY KEY ("id_vivienda")
);

-- CreateTable
CREATE TABLE "habitaciones" (
    "id_habitacion" SERIAL NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "id_vivienda" INTEGER NOT NULL,

    CONSTRAINT "habitaciones_pkey" PRIMARY KEY ("id_habitacion")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id_categoria" SERIAL NOT NULL,
    "nombre_categoria" VARCHAR(50) NOT NULL,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id_categoria")
);

-- CreateTable
CREATE TABLE "fases" (
    "id_fase" SERIAL NOT NULL,
    "nombre_fase" VARCHAR(30) NOT NULL,
    "descripcion" VARCHAR(100),

    CONSTRAINT "fases_pkey" PRIMARY KEY ("id_fase")
);

-- CreateTable
CREATE TABLE "equipos" (
    "id_equipo" SERIAL NOT NULL,
    "nombre_equipo" VARCHAR(100) NOT NULL,
    "potencia_w" INTEGER NOT NULL,
    "voltaje" INTEGER NOT NULL,
    "corriente_a" DECIMAL(10,2) NOT NULL,
    "referencia" VARCHAR(120),
    "id_categoria" INTEGER NOT NULL,
    "id_habitacion" INTEGER NOT NULL,
    "id_fase" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "hora_encendido" TIMESTAMP(3),

    CONSTRAINT "equipos_pkey" PRIMARY KEY ("id_equipo")
);

-- CreateTable
CREATE TABLE "registros_consumo" (
    "id_registro" SERIAL NOT NULL,
    "id_equipo" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "hora_inicio" TIMESTAMP(3) NOT NULL,
    "hora_fin" TIMESTAMP(3) NOT NULL,
    "minutos_activo" VARCHAR(15) NOT NULL,
    "consumo_kwh" DECIMAL(11,3) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_consumo_pkey" PRIMARY KEY ("id_registro")
);

-- CreateTable
CREATE TABLE "consumo_diario" (
    "id_consumo_diario" SERIAL NOT NULL,
    "id_vivienda" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "total_kwh" DECIMAL(10,3),
    "tarifa_bs" DECIMAL(10,2),
    "tasa_dolar" DECIMAL(10,4),
    "costo_bs" DECIMAL(10,2),
    "costo_usd" DECIMAL(10,2),
    "fase_a_kwh" DECIMAL(10,3),
    "fase_b_kwh" DECIMAL(10,3),
    "categoria_mayor_consumo" VARCHAR(50) NOT NULL DEFAULT '',
    "equipo_mayor_consumo" VARCHAR(100) NOT NULL DEFAULT '',
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consumo_diario_pkey" PRIMARY KEY ("id_consumo_diario")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id_audit" SERIAL NOT NULL,
    "id_usuario" INTEGER,
    "accion" VARCHAR(80) NOT NULL,
    "recurso" VARCHAR(60) NOT NULL,
    "recurso_id" VARCHAR(60),
    "ip" VARCHAR(64),
    "user_agent" VARCHAR(255),
    "request_id" VARCHAR(64),
    "detalles" JSONB,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id_audit")
);

-- CreateTable
CREATE TABLE "telemetria_lecturas" (
    "id_lectura" SERIAL NOT NULL,
    "id_vivienda" INTEGER NOT NULL,
    "id_equipo" INTEGER,
    "voltaje_v" DECIMAL(7,2) NOT NULL,
    "corriente_a" DECIMAL(8,3) NOT NULL,
    "potencia_w" DECIMAL(10,2) NOT NULL,
    "factor_potencia" DECIMAL(4,3),
    "frecuencia_hz" DECIMAL(5,2),
    "temperatura_c" DECIMAL(5,2),
    "desbalance_pct" DECIMAL(5,2),
    "anomalia" BOOLEAN NOT NULL DEFAULT false,
    "detalle_anomalia" VARCHAR(160),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "telemetria_lecturas_pkey" PRIMARY KEY ("id_lectura")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "usuarios"("correo");

-- CreateIndex
CREATE INDEX "usuarios_nombre_idx" ON "usuarios"("nombre");

-- CreateIndex
CREATE INDEX "viviendas_id_usuario_idx" ON "viviendas"("id_usuario");

-- CreateIndex
CREATE INDEX "habitaciones_id_vivienda_idx" ON "habitaciones"("id_vivienda");

-- CreateIndex
CREATE INDEX "equipos_id_habitacion_activo_idx" ON "equipos"("id_habitacion", "activo");

-- CreateIndex
CREATE INDEX "equipos_id_categoria_idx" ON "equipos"("id_categoria");

-- CreateIndex
CREATE INDEX "equipos_id_fase_idx" ON "equipos"("id_fase");

-- CreateIndex
CREATE INDEX "registros_consumo_fecha_idx" ON "registros_consumo"("fecha");

-- CreateIndex
CREATE INDEX "registros_consumo_id_equipo_fecha_idx" ON "registros_consumo"("id_equipo", "fecha");

-- CreateIndex
CREATE INDEX "consumo_diario_fecha_idx" ON "consumo_diario"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "consumo_diario_id_vivienda_fecha_key" ON "consumo_diario"("id_vivienda", "fecha");

-- CreateIndex
CREATE INDEX "audit_logs_creado_en_idx" ON "audit_logs"("creado_en");

-- CreateIndex
CREATE INDEX "audit_logs_id_usuario_creado_en_idx" ON "audit_logs"("id_usuario", "creado_en");

-- CreateIndex
CREATE INDEX "audit_logs_accion_idx" ON "audit_logs"("accion");

-- CreateIndex
CREATE INDEX "telemetria_lecturas_id_vivienda_creado_en_idx" ON "telemetria_lecturas"("id_vivienda", "creado_en");

-- CreateIndex
CREATE INDEX "telemetria_lecturas_anomalia_creado_en_idx" ON "telemetria_lecturas"("anomalia", "creado_en");

-- AddForeignKey
ALTER TABLE "viviendas" ADD CONSTRAINT "viviendas_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habitaciones" ADD CONSTRAINT "habitaciones_id_vivienda_fkey" FOREIGN KEY ("id_vivienda") REFERENCES "viviendas"("id_vivienda") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipos" ADD CONSTRAINT "equipos_id_categoria_fkey" FOREIGN KEY ("id_categoria") REFERENCES "categorias"("id_categoria") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipos" ADD CONSTRAINT "equipos_id_habitacion_fkey" FOREIGN KEY ("id_habitacion") REFERENCES "habitaciones"("id_habitacion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipos" ADD CONSTRAINT "equipos_id_fase_fkey" FOREIGN KEY ("id_fase") REFERENCES "fases"("id_fase") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_consumo" ADD CONSTRAINT "registros_consumo_id_equipo_fkey" FOREIGN KEY ("id_equipo") REFERENCES "equipos"("id_equipo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumo_diario" ADD CONSTRAINT "consumo_diario_id_vivienda_fkey" FOREIGN KEY ("id_vivienda") REFERENCES "viviendas"("id_vivienda") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "telemetria_lecturas" ADD CONSTRAINT "telemetria_lecturas_id_vivienda_fkey" FOREIGN KEY ("id_vivienda") REFERENCES "viviendas"("id_vivienda") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "telemetria_lecturas" ADD CONSTRAINT "telemetria_lecturas_id_equipo_fkey" FOREIGN KEY ("id_equipo") REFERENCES "equipos"("id_equipo") ON DELETE SET NULL ON UPDATE CASCADE;
