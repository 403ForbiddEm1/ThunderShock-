// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Home (Dashboard) con Prisma  ║
// ║  KPIs, Habitaciones, Toggle, Corte General y Desbalance      ║
// ║  Transacciones atómicas + métricas eléctricas Prometheus     ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Response, NextFunction } from 'express';
import prisma from '../config/prisma';
import type { AuthRequest } from '../middlewares/auth.middleware';
import {
  clasificarEstadoHabitacion,
  clasificarEstadoSistema,
  calcularBalanceFases,
  consumoPorHora,
  detectarHoraPico,
  calcularConsumoTotal,
  generarRecomendaciones,
  calcularDistribucionCategorias,
} from '../utils/calculosElectricos';
import { getDayBounds, formatDuracionHhMmSs, parseDateOnly } from '../utils/fechas';
import { obtenerTarifaActual } from '../services/tarifa.service';
import { registrarAuditoria } from '../services/audit.service';
import {
  updateElectricalTelemetryGauges,
  electricalCutoffsTotal,
} from '../telemetry/metrics';
import { logger } from '../telemetry/logger';

const UMBRAL_DESBALANCE = 70;

function getIcono(categoria: string): string {
  const cat = categoria.trim();
  const iconos: Record<string, string> = {
    climatizacion: 'Snowflake',
    Entretenimiento: 'Tv',
    'Carga/electronicos': 'Laptop',
    Iluminacion: 'Lightbulb',
    Electrodomesticos: 'Refrigerator',
    Otros: 'Plug',
  };
  return iconos[cat] || 'Plug';
}

// ─── GET /api/dashboard ─────────────────────────────────────────
export const getDashboard = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const { start, end } = getDayBounds();

    // Consultas en paralelo para reducir latencia total
    const [habitacionesDb, registrosDb, tarifa] = await Promise.all([
      prisma.habitacion.findMany({
        where: { id_vivienda: viviendaId },
        orderBy: { id_habitacion: 'asc' },
        include: {
          equipos: {
            orderBy: { id_equipo: 'asc' },
            include: {
              categoria: { select: { nombre_categoria: true } },
              fase: { select: { nombre_fase: true } },
            },
          },
        },
      }),
      prisma.registroConsumo.findMany({
        where: {
          fecha: { gte: start, lte: end },
          equipo: { habitacion: { id_vivienda: viviendaId } },
        },
        orderBy: { hora_inicio: 'asc' },
        include: {
          equipo: {
            select: {
              potencia_w: true,
              id_fase: true,
              nombre_equipo: true,
              id_habitacion: true,
              categoria: { select: { nombre_categoria: true } },
              fase: { select: { nombre_fase: true } },
            },
          },
        },
      }),
      obtenerTarifaActual(viviendaId),
    ]);

    let totalEquipos = 0;
    let totalEquiposActivos = 0;
    let potenciaActivaW = 0;
    let faseA = 0;
    let faseB = 0;

    const habitaciones = habitacionesDb.map((hab) => {
      let habPotenciaKw = 0;

      const dispositivos = hab.equipos.map((e) => {
        totalEquipos++;
        if (e.activo) {
          totalEquiposActivos++;
          potenciaActivaW += e.potencia_w;
          const potKw = e.potencia_w / 1000;
          habPotenciaKw += potKw;

          if (e.fase.nombre_fase === 'Fase a') faseA += potKw;
          else if (e.fase.nombre_fase === 'Fase b') faseB += potKw;
          else {
            faseA += potKw / 2;
            faseB += potKw / 2;
          }
        }

        return {
          id: String(e.id_equipo),
          nombre: e.nombre_equipo,
          icono: getIcono(e.categoria.nombre_categoria),
          potencia_w: e.potencia_w,
          activo: e.activo,
          fase: e.fase.nombre_fase,
          referencia: e.referencia,
        };
      });

      return {
        id: String(hab.id_habitacion),
        nombre: hab.nombre,
        dispositivos,
        potencia_total: habPotenciaKw,
        potencia_kw: Number(habPotenciaKw.toFixed(3)),
        estado: clasificarEstadoHabitacion(habPotenciaKw),
      };
    });

    const potenciaTotalKw = potenciaActivaW / 1000;
    const balance = calcularBalanceFases(faseA, faseB);

    // Actualizar gauges Prometheus de telemetría eléctrica
    updateElectricalTelemetryGauges({
      viviendaId,
      activePowerKw: Number(potenciaTotalKw.toFixed(3)),
      activeDevices: totalEquiposActivos,
      imbalancePct: balance.desbalance,
    });

    const registrosMapped = registrosDb.map((rc) => ({
      id_registro: rc.id_registro,
      id_equipo: rc.id_equipo,
      fecha: rc.fecha.toISOString(),
      hora_inicio: rc.hora_inicio.toISOString(),
      hora_fin: rc.hora_fin.toISOString(),
      minutos_activo: rc.minutos_activo,
      consumo_kwh: Number(rc.consumo_kwh),
      potencia_w: rc.equipo.potencia_w,
      id_fase: rc.equipo.id_fase,
      nombre_equipo: rc.equipo.nombre_equipo,
      nombre_categoria: rc.equipo.categoria.nombre_categoria,
      nombre_fase: rc.equipo.fase.nombre_fase,
      id_habitacion: rc.equipo.id_habitacion,
    }));

    const consumoHorario = consumoPorHora(registrosMapped);
    const horaPico = detectarHoraPico(consumoHorario);
    const consumoDiarioKwh = calcularConsumoTotal(registrosMapped);
    const consumoDiarioBs = Number((consumoDiarioKwh * tarifa).toFixed(2));
    const distribucion = calcularDistribucionCategorias(registrosMapped);
    const estado = clasificarEstadoSistema(potenciaTotalKw);
    const recomendaciones = generarRecomendaciones({
      distribucion,
      balance,
      estado,
      hora_pico: horaPico,
    });

    res.json({
      potencia_activa_kw: Number(potenciaTotalKw.toFixed(3)),
      cargas_activas: totalEquiposActivos,
      cargas_totales: totalEquipos,
      consumo_diario_kwh: consumoDiarioKwh,
      consumo_diario_bs: consumoDiarioBs,
      tarifa_bs_kwh: tarifa,
      hora_pico: horaPico,
      fase_dominante: balance.fase_dominante,
      desbalance_porcentaje: balance.desbalance,
      estado_sistema: estado,
      consumo_horario: consumoHorario,
      habitaciones,
      balance_fases: {
        fase_a_kw: balance.fase_a_kw,
        fase_b_kw: balance.fase_b_kw,
        desbalance: balance.desbalance,
      },
      distribucion_categorias: distribucion,
      recomendaciones,
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/estado-habitaciones ───────────────────────────────
export const getEstadoHabitaciones = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;

    const habitacionesDb = await prisma.habitacion.findMany({
      where: { id_vivienda: viviendaId },
      orderBy: { id_habitacion: 'asc' },
      include: {
        equipos: {
          where: { activo: true },
          select: { potencia_w: true },
        },
      },
    });

    const habitaciones = habitacionesDb.map((h) => {
      const potenciaKw =
        h.equipos.reduce((sum, e) => sum + e.potencia_w, 0) / 1000;
      return {
        habitacion_id: String(h.id_habitacion),
        nombre: h.nombre,
        estado: clasificarEstadoHabitacion(potenciaKw),
        potencia_kw: Number(potenciaKw.toFixed(3)),
      };
    });

    res.json(habitaciones);
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/analisis ──────────────────────────────────────────
export const getAnalisis = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const { start, end } = getDayBounds();

    const [equipos, regAgg] = await Promise.all([
      prisma.equipo.findMany({
        where: { habitacion: { id_vivienda: viviendaId } },
        include: {
          categoria: { select: { nombre_categoria: true } },
          fase: { select: { nombre_fase: true } },
          habitacion: { select: { nombre: true } },
        },
      }),
      prisma.registroConsumo.aggregate({
        where: {
          fecha: { gte: start, lte: end },
          equipo: { habitacion: { id_vivienda: viviendaId } },
        },
        _max: { consumo_kwh: true },
        _avg: { consumo_kwh: true },
      }),
    ]);

    const equiposActivos = equipos.filter((e) => e.activo);
    const potenciaTotal =
      equiposActivos.reduce((s, e) => s + e.potencia_w, 0) / 1000;

    let faseA = 0;
    let faseB = 0;
    const catMap: Record<string, number> = {};
    const habMap: Record<string, number> = {};
    let totalPot = 0;

    for (const e of equiposActivos) {
      const pk = e.potencia_w / 1000;
      if (e.fase.nombre_fase === 'Fase a') faseA += pk;
      else if (e.fase.nombre_fase === 'Fase b') faseB += pk;
      else {
        faseA += pk / 2;
        faseB += pk / 2;
      }

      const cat = e.categoria.nombre_categoria.trim();
      catMap[cat] = (catMap[cat] || 0) + e.potencia_w;
      totalPot += e.potencia_w;

      habMap[e.habitacion.nombre] =
        (habMap[e.habitacion.nombre] || 0) + e.potencia_w;
    }

    const balance = calcularBalanceFases(faseA, faseB);

    const colores: Record<string, string> = {
      climatizacion: '#3b82f6',
      Entretenimiento: '#8b5cf6',
      'Carga/electronicos': '#06b6d4',
      Iluminacion: '#f59e0b',
      Electrodomesticos: '#ef4444',
      Otros: '#6b7280',
    };

    const distribucion = Object.entries(catMap).map(([cat, w]) => ({
      categoria: cat,
      porcentaje: totalPot > 0 ? Number(((w / totalPot) * 100).toFixed(1)) : 0,
      color: colores[cat] || '#6b7280',
    }));

    const catDominante = distribucion.reduce(
      (max, c) => (c.porcentaje > max.porcentaje ? c : max),
      { categoria: '', porcentaje: 0, color: '' }
    );

    const habCritica = Object.entries(habMap).reduce(
      (max, [nombre, w]) => (w > max[1] ? [nombre, w] : max),
      ['', 0] as [string, number]
    );

    const mayorConsumidor = equiposActivos.reduce<typeof equiposActivos[number] | null>(
      (max, e) => (!max || e.potencia_w > max.potencia_w ? e : max),
      null
    );

    const estado = clasificarEstadoSistema(potenciaTotal);
    const maxDiaKw = Number(regAgg._max.consumo_kwh ?? 0);
    const promedioKw = Number(regAgg._avg.consumo_kwh ?? 0);

    const recomendaciones = generarRecomendaciones({
      distribucion,
      balance,
      estado,
      hora_pico: '18:00',
    });

    res.json({
      categoria_dominante: catDominante.categoria,
      habitacion_critica: habCritica[0],
      recomendaciones,
      estado_sistema: {
        estado,
        potencia_total_kw: Number(potenciaTotal.toFixed(3)),
        mensaje:
          estado === 'NORMAL'
            ? 'Sistema operando normalmente'
            : estado === 'MEDIO'
            ? 'Consumo moderado detectado'
            : 'Consumo crítico - Considere reducir cargas',
      },
      balance_fases: {
        fase_a_kw: balance.fase_a_kw,
        fase_b_kw: balance.fase_b_kw,
        desbalance: balance.desbalance,
      },
      distribucion_categorias: distribucion,
      estadisticas: {
        max_dia_kw: Number(maxDiaKw.toFixed(3)),
        promedio_kw: Number(promedioKw.toFixed(3)),
        mayor_consumidor: mayorConsumidor?.nombre_equipo || 'N/A',
        mayor_consumidor_kw: mayorConsumidor ? mayorConsumidor.potencia_w / 1000 : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

function buildConsumptionRecordFromCutoff(
  equipo: { id_equipo: number; potencia_w: number; hora_encendido: Date | null },
  ahora: Date
) {
  if (!equipo.hora_encendido) return null;
  const horaInicio = new Date(equipo.hora_encendido);
  const diferenciaMs = ahora.getTime() - horaInicio.getTime();
  const horas = diferenciaMs / 3600000;

  // Solo registrar si estuvo activo al menos 1 minuto
  if (horas < 1 / 60) return null;

  const consumoKwh = Number(((equipo.potencia_w / 1000) * horas).toFixed(3));
  const fecha = parseDateOnly(horaInicio.toISOString().slice(0, 10));
  const minutosActivo = formatDuracionHhMmSs(diferenciaMs);

  return {
    id_equipo: equipo.id_equipo,
    fecha,
    hora_inicio: horaInicio,
    hora_fin: ahora,
    minutos_activo: minutosActivo,
    consumo_kwh: consumoKwh,
  };
}

// ─── POST /api/toggle/:habitacionId/:dispositivoId ──────────────
export const toggleDispositivo = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const dispositivoId = Number(req.params.dispositivoId);

    const equipo = await prisma.equipo.findFirst({
      where: {
        id_equipo: dispositivoId,
        habitacion: { id_vivienda: viviendaId },
      },
      select: {
        id_equipo: true,
        nombre_equipo: true,
        activo: true,
        potencia_w: true,
        hora_encendido: true,
      },
    });

    if (!equipo) {
      res.status(404).json({ mensaje: 'Dispositivo no encontrado en su vivienda' });
      return;
    }

    const nuevoEstado = !equipo.activo;
    const ahora = new Date();

    await prisma.$transaction(async (tx) => {
      if (nuevoEstado) {
        await tx.equipo.update({
          where: { id_equipo: dispositivoId },
          data: { activo: true, hora_encendido: ahora },
        });
      } else {
        await tx.equipo.update({
          where: { id_equipo: dispositivoId },
          data: { activo: false, hora_encendido: null },
        });

        const record = buildConsumptionRecordFromCutoff(equipo, ahora);
        if (record) {
          await tx.registroConsumo.create({ data: record });
          logger.info(
            { id_equipo: dispositivoId, consumo_kwh: record.consumo_kwh },
            'Registro automático de consumo creado al apagar equipo'
          );
        }
      }
    });

    const desbalanceInfo = await verificarDesbalance(viviendaId);

    registrarAuditoria({
      accion: nuevoEstado ? 'EQUIPO_ENCENDIDO' : 'EQUIPO_APAGADO',
      recurso: 'equipos',
      recursoId: dispositivoId,
      detalles: {
        nombre_equipo: equipo.nombre_equipo,
        desbalance_pct: desbalanceInfo.desbalance,
      },
    });

    res.json({
      mensaje: nuevoEstado ? 'Dispositivo encendido' : 'Dispositivo apagado',
      activo: nuevoEstado,
      desbalance: desbalanceInfo,
    });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/corte-general ────────────────────────────────────
export const corteGeneral = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const ahora = new Date();

    const equiposEncendidos = await prisma.equipo.findMany({
      where: {
        activo: true,
        habitacion: { id_vivienda: viviendaId },
      },
      select: {
        id_equipo: true,
        potencia_w: true,
        hora_encendido: true,
      },
    });

    const nuevosRegistros = equiposEncendidos
      .map((eq) => buildConsumptionRecordFromCutoff(eq, ahora))
      .filter((r): r is NonNullable<typeof r> => r !== null);

    // Transacción en bloque (createMany + updateMany, elimina N+1 queries)
    await prisma.$transaction(async (tx) => {
      if (nuevosRegistros.length > 0) {
        await tx.registroConsumo.createMany({ data: nuevosRegistros });
      }
      await tx.equipo.updateMany({
        where: { habitacion: { id_vivienda: viviendaId } },
        data: { activo: false, hora_encendido: null },
      });
    });

    electricalCutoffsTotal.inc({ tipo: 'general', vivienda_id: String(viviendaId) });
    updateElectricalTelemetryGauges({
      viviendaId,
      activePowerKw: 0,
      activeDevices: 0,
      imbalancePct: 0,
    });

    registrarAuditoria({
      accion: 'CORTE_GENERAL_EJECUTADO',
      recurso: 'viviendas',
      recursoId: viviendaId,
      detalles: { equipos_apagados: equiposEncendidos.length },
    });

    res.json({ mensaje: 'Corte general ejecutado. Todos los dispositivos apagados.' });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/corte-desbalance ─────────────────────────────────
export const corteDesbalance = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const ahora = new Date();

    const equiposActivos = await prisma.equipo.findMany({
      where: {
        activo: true,
        habitacion: { id_vivienda: viviendaId },
      },
      select: {
        id_equipo: true,
        potencia_w: true,
        hora_encendido: true,
      },
    });

    const idsActivos = equiposActivos.map((e) => e.id_equipo);
    const nuevosRegistros = equiposActivos
      .map((eq) => buildConsumptionRecordFromCutoff(eq, ahora))
      .filter((r): r is NonNullable<typeof r> => r !== null);

    await prisma.$transaction(async (tx) => {
      if (nuevosRegistros.length > 0) {
        await tx.registroConsumo.createMany({ data: nuevosRegistros });
      }
      await tx.equipo.updateMany({
        where: { habitacion: { id_vivienda: viviendaId } },
        data: { activo: false, hora_encendido: null },
      });
    });

    electricalCutoffsTotal.inc({ tipo: 'desbalance', vivienda_id: String(viviendaId) });
    registrarAuditoria({
      accion: 'CORTE_DESBALANCE_EJECUTADO',
      recurso: 'viviendas',
      recursoId: viviendaId,
      detalles: { equipos_afectados: idsActivos.length },
    });

    // Re-encender en bloque después de 5 segundos (sin N+1 loop)
    if (idsActivos.length > 0) {
      const timer = setTimeout(async () => {
        try {
          await prisma.equipo.updateMany({
            where: { id_equipo: { in: idsActivos } },
            data: { activo: true, hora_encendido: new Date() },
          });
          logger.info(
            { viviendaId, equiposReencendidos: idsActivos.length },
            'Equipos re-encendidos automáticamente tras corte por desbalance'
          );
        } catch (err) {
          logger.error({ err }, 'Error al re-encender equipos tras corte por desbalance');
        }
      }, 5000);
      timer.unref();
    }

    res.json({
      mensaje:
        'Desbalance de fases detectado. Corte de 5 segundos ejecutado. Los equipos se re-encenderán automáticamente.',
      equipos_afectados: equiposActivos.length,
    });
  } catch (error) {
    next(error);
  }
};

async function verificarDesbalance(
  viviendaId: number
): Promise<{ desbalance: number; critico: boolean }> {
  const activos = await prisma.equipo.findMany({
    where: {
      activo: true,
      habitacion: { id_vivienda: viviendaId },
    },
    select: {
      potencia_w: true,
      fase: { select: { nombre_fase: true } },
    },
  });

  let faseA = 0;
  let faseB = 0;
  let potenciaActivaKw = 0;

  for (const e of activos) {
    const kw = e.potencia_w / 1000;
    potenciaActivaKw += kw;
    if (e.fase.nombre_fase === 'Fase a') faseA += kw;
    else if (e.fase.nombre_fase === 'Fase b') faseB += kw;
    else {
      faseA += kw / 2;
      faseB += kw / 2;
    }
  }

  const balance = calcularBalanceFases(faseA, faseB);
  updateElectricalTelemetryGauges({
    viviendaId,
    activePowerKw: Number(potenciaActivaKw.toFixed(3)),
    activeDevices: activos.length,
    imbalancePct: balance.desbalance,
  });

  return {
    desbalance: balance.desbalance,
    critico: balance.desbalance >= UMBRAL_DESBALANCE,
  };
}
