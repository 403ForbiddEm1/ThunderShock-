// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Motor de Cálculo Diario Multi-Vivienda       ║
// ║  Usa Prisma Upsert, métricas Prometheus y apagado limpio     ║
// ╚══════════════════════════════════════════════════════════════╝

import cron, { ScheduledTask } from 'node-cron';
import prisma from '../config/prisma';
import { calcularConsumoTotal } from './calculosElectricos';
import { getDayBounds, parseDateOnly } from './fechas';
import { obtenerTarifaActual } from '../services/tarifa.service';
import { logger } from '../telemetry/logger';
import { cronRunsTotal, cronDurationSeconds } from '../telemetry/metrics';

let scheduledCronTask: ScheduledTask | null = null;

async function procesarConsumoVivienda(
  viviendaId: number,
  fechaStr: string
): Promise<void> {
  const { start, end } = getDayBounds(fechaStr);
  const fechaDate = parseDateOnly(fechaStr);

  const registros = await prisma.registroConsumo.findMany({
    where: {
      fecha: { gte: start, lte: end },
      equipo: { habitacion: { id_vivienda: viviendaId } },
    },
    select: {
      consumo_kwh: true,
      id_equipo: true,
      equipo: {
        select: {
          nombre_equipo: true,
          categoria: { select: { nombre_categoria: true } },
          fase: { select: { nombre_fase: true } },
        },
      },
    },
  });

  if (registros.length === 0) {
    logger.debug({ viviendaId, fecha: fechaStr }, 'Motor diario: sin registros para procesar');
    return;
  }

  const normalized = registros.map((r) => ({
    consumo_kwh: Number(r.consumo_kwh),
    id_equipo: r.id_equipo,
    nombre_equipo: r.equipo.nombre_equipo,
    nombre_categoria: r.equipo.categoria.nombre_categoria.trim(),
    nombre_fase: r.equipo.fase.nombre_fase,
  }));

  const totalKwh = calcularConsumoTotal(normalized);

  let faseAKwh = 0;
  let faseBKwh = 0;
  const consumoPorCat: Record<string, number> = {};
  const consumoPorEquipo: Record<number, { nombre: string; total: number }> = {};

  for (const r of normalized) {
    if (r.nombre_fase === 'Fase a') faseAKwh += r.consumo_kwh;
    else if (r.nombre_fase === 'Fase b') faseBKwh += r.consumo_kwh;
    else {
      faseAKwh += r.consumo_kwh / 2;
      faseBKwh += r.consumo_kwh / 2;
    }

    consumoPorCat[r.nombre_categoria] =
      (consumoPorCat[r.nombre_categoria] || 0) + r.consumo_kwh;

    if (!consumoPorEquipo[r.id_equipo]) {
      consumoPorEquipo[r.id_equipo] = { nombre: r.nombre_equipo, total: 0 };
    }
    consumoPorEquipo[r.id_equipo].total += r.consumo_kwh;
  }

  const catMayor = Object.entries(consumoPorCat).sort((a, b) => b[1] - a[1])[0];
  const equipoMayor = Object.values(consumoPorEquipo).sort(
    (a, b) => b.total - a.total
  )[0];

  const tarifa = await obtenerTarifaActual(viviendaId);
  const costoBs = Number((totalKwh * tarifa).toFixed(2));

  await prisma.consumoDiario.upsert({
    where: {
      id_vivienda_fecha: {
        id_vivienda: viviendaId,
        fecha: fechaDate,
      },
    },
    update: {
      total_kwh: totalKwh,
      tarifa_bs: tarifa,
      costo_bs: costoBs,
      fase_a_kwh: Number(faseAKwh.toFixed(3)),
      fase_b_kwh: Number(faseBKwh.toFixed(3)),
      categoria_mayor_consumo: catMayor ? catMayor[0] : '',
      equipo_mayor_consumo: equipoMayor ? equipoMayor.nombre : '',
    },
    create: {
      id_vivienda: viviendaId,
      fecha: fechaDate,
      total_kwh: totalKwh,
      tarifa_bs: tarifa,
      costo_bs: costoBs,
      fase_a_kwh: Number(faseAKwh.toFixed(3)),
      fase_b_kwh: Number(faseBKwh.toFixed(3)),
      categoria_mayor_consumo: catMayor ? catMayor[0] : '',
      equipo_mayor_consumo: equipoMayor ? equipoMayor.nombre : '',
    },
  });

  logger.info(
    { viviendaId, fecha: fechaStr, totalKwh, costoBs },
    'Motor diario completado para vivienda'
  );
}

// ─── FUNCIÓN PRINCIPAL DEL MOTOR ────────────────────────────────
export async function ejecutarMotorDiario(fecha?: string): Promise<void> {
  const fechaCalculo = fecha || new Date().toISOString().slice(0, 10);
  const start = process.hrtime.bigint();

  try {
    const viviendas = await prisma.vivienda.findMany({
      select: { id_vivienda: true },
    });

    for (const v of viviendas) {
      await procesarConsumoVivienda(v.id_vivienda, fechaCalculo);
    }

    const durationSec = Number(process.hrtime.bigint() - start) / 1_000_000_000;
    cronRunsTotal.inc({ status: 'success' });
    cronDurationSeconds.observe(durationSec);
  } catch (error) {
    cronRunsTotal.inc({ status: 'error' });
    logger.error(
      { err: error instanceof Error ? error.message : String(error), fecha: fechaCalculo },
      'Error en ejecución del motor de cálculo diario'
    );
  }
}

// ─── PROGRAMADOR DE TAREAS ──────────────────────────────────────
export function iniciarCronMotor(): void {
  logger.info('Motor de cálculo diario programado (todos los días a las 23:59)');

  scheduledCronTask = cron.schedule('59 23 * * *', async () => {
    logger.info('Ejecutando motor de cálculo diario programado...');
    await ejecutarMotorDiario();
  });

  // Verificación diferida de datos pendientes del día anterior (si la BD ya está conectada)
  const startupTimer = setTimeout(async () => {
    try {
      const ayer = new Date();
      ayer.setDate(ayer.getDate() - 1);
      const fechaAyer = ayer.toISOString().slice(0, 10);
      const fechaDate = parseDateOnly(fechaAyer);

      const viviendas = await prisma.vivienda.findMany({
        select: { id_vivienda: true },
      });

      for (const v of viviendas) {
        const existe = await prisma.consumoDiario.findUnique({
          where: {
            id_vivienda_fecha: {
              id_vivienda: v.id_vivienda,
              fecha: fechaDate,
            },
          },
          select: { id_consumo_diario: true },
        });

        if (!existe) {
          await procesarConsumoVivienda(v.id_vivienda, fechaAyer);
        }
      }
    } catch {
      logger.debug('Verificación inicial de cron omitida (PostgreSQL aún no conectado)');
    }
  }, 5000);
  startupTimer.unref();
}

export function detenerCronMotor(): void {
  if (scheduledCronTask) {
    scheduledCronTask.stop();
    scheduledCronTask = null;
  }
}
