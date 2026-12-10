// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Historial (Prisma Postgres)  ║
// ║  Consultas por rango indexado B-Tree + anti-IDOR + Upsert    ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Response, NextFunction } from 'express';
import prisma from '../config/prisma';
import type { AuthRequest } from '../middlewares/auth.middleware';
import {
  calcularConsumoTotal,
  promedioConsumo,
  consumoPorHora,
  calcularDistribucionCategorias,
  calcularBalanceFases,
  clasificarEstadoSistema,
  generarRecomendaciones,
  detectarHoraPico,
} from '../utils/calculosElectricos';
import {
  getDayBounds,
  getMonthBounds,
  parseDateOnly,
  parseFechaHora,
} from '../utils/fechas';
import { obtenerTarifaActual, invalidarCacheTarifa } from '../services/tarifa.service';
import { registrarAuditoria } from '../services/audit.service';

// ─── GET /api/historial?fecha=YYYY-MM ───────────────────────────
export const getHistorial = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const fecha =
      (req.query.fecha as string) || new Date().toISOString().slice(0, 7);
    const [anio, mes] = fecha.split('-').map(Number);
    const { start, end } = getMonthBounds(anio, mes);

    // Rango indexable [start, end) en PostgreSQL (evita YEAR()/MONTH() seq scan)
    const [registrosMes, tarifa] = await Promise.all([
      prisma.registroConsumo.findMany({
        where: {
          fecha: { gte: start, lt: end },
          equipo: { habitacion: { id_vivienda: viviendaId } },
        },
        select: {
          fecha: true,
          consumo_kwh: true,
        },
      }),
      obtenerTarifaActual(viviendaId),
    ]);

    const kwhPorDia = new Map<number, number>();
    for (const r of registrosMes) {
      const diaUtc = r.fecha.getUTCDate();
      kwhPorDia.set(diaUtc, (kwhPorDia.get(diaUtc) || 0) + Number(r.consumo_kwh));
    }

    let totalKwh = 0;
    let maxDia = 0;
    for (const val of kwhPorDia.values()) {
      totalKwh += val;
      if (val > maxDia) maxDia = val;
    }

    const diasConDatos = kwhPorDia.size;
    const promedio = promedioConsumo(totalKwh, diasConDatos);
    const diasEnMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();

    const dias: Array<{
      dia: number;
      kwh: number;
      costo: number;
      nivel: 'sin_datos' | 'bajo' | 'medio' | 'alto';
    }> = [];

    for (let d = 1; d <= diasEnMes; d++) {
      const kwh = kwhPorDia.get(d) ?? 0;
      const costo = Number((kwh * tarifa).toFixed(2));

      let nivel: 'sin_datos' | 'bajo' | 'medio' | 'alto' = 'sin_datos';
      if (kwh > 0) {
        if (kwh < promedio * 0.7) nivel = 'bajo';
        else if (kwh < promedio * 1.3) nivel = 'medio';
        else nivel = 'alto';
      }

      dias.push({
        dia: d,
        kwh: Number(kwh.toFixed(3)),
        costo,
        nivel,
      });
    }

    const semanas: { semana: string; promedio: number }[] = [];
    for (let s = 0; s < Math.ceil(diasEnMes / 7); s++) {
      const diasSemana = dias.slice(s * 7, (s + 1) * 7);
      const diasConConsumo = diasSemana.filter((d) => d.kwh > 0);
      const promSemana =
        diasConConsumo.length > 0
          ? diasConConsumo.reduce((sum, d) => sum + d.kwh, 0) /
            diasConConsumo.length
          : 0;
      semanas.push({
        semana: `Semana ${s + 1}`,
        promedio: Number(promSemana.toFixed(2)),
      });
    }

    res.json({
      anio,
      mes,
      dias,
      total_kwh: Number(totalKwh.toFixed(3)),
      promedio_diario: promedio,
      max_dia: Number(maxDia.toFixed(3)),
      total_costo: Number((totalKwh * tarifa).toFixed(2)),
      tarifa,
      semanas,
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/historial/mensual ─────────────────────────────────
export const getHistorialMensual = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;

    // Agregación nativa PostgreSQL con TO_CHAR parametrizado seguro ($1)
    const rows = await prisma.$queryRaw<Array<{ mes: string; kwh: unknown }>>`
      SELECT
        TO_CHAR(rc.fecha, 'YYYY-MM') AS mes,
        SUM(rc.consumo_kwh) AS kwh
      FROM registros_consumo rc
      JOIN equipos e ON rc.id_equipo = e.id_equipo
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = ${viviendaId}
      GROUP BY TO_CHAR(rc.fecha, 'YYYY-MM')
      ORDER BY mes DESC
      LIMIT 12
    `;

    const meses = rows.map((r) => ({
      mes: r.mes,
      kwh: Number(Number(r.kwh ?? 0).toFixed(3)),
    }));

    res.json(meses);
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/historial/dia/:fecha ──────────────────────────────
export const getHistorialDia = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const fecha = String(req.params.fecha);
    const { start, end } = getDayBounds(fecha);

    const [registrosDb, tarifa] = await Promise.all([
      prisma.registroConsumo.findMany({
        where: {
          fecha: { gte: start, lte: end },
          equipo: { habitacion: { id_vivienda: viviendaId } },
        },
        orderBy: { hora_inicio: 'asc' },
        include: {
          equipo: {
            select: {
              nombre_equipo: true,
              potencia_w: true,
              voltaje: true,
              corriente_a: true,
              id_fase: true,
              id_habitacion: true,
              categoria: { select: { nombre_categoria: true } },
              fase: { select: { nombre_fase: true } },
              habitacion: { select: { nombre: true } },
            },
          },
        },
      }),
      obtenerTarifaActual(viviendaId),
    ]);

    const registros = registrosDb.map((rc) => ({
      id_registro: rc.id_registro,
      id_equipo: rc.id_equipo,
      fecha: rc.fecha.toISOString(),
      hora_inicio: rc.hora_inicio.toISOString(),
      hora_fin: rc.hora_fin.toISOString(),
      minutos_activo: rc.minutos_activo,
      consumo_kwh: Number(rc.consumo_kwh),
      nombre_equipo: rc.equipo.nombre_equipo,
      potencia_w: rc.equipo.potencia_w,
      voltaje: rc.equipo.voltaje,
      corriente_a: Number(rc.equipo.corriente_a),
      id_fase: rc.equipo.id_fase,
      nombre_categoria: rc.equipo.categoria.nombre_categoria,
      nombre_fase: rc.equipo.fase.nombre_fase,
      nombre_habitacion: rc.equipo.habitacion.nombre,
      id_habitacion: rc.equipo.id_habitacion,
    }));

    const totalKwh = calcularConsumoTotal(registros);
    const consumoHorario = consumoPorHora(registros);
    const distribucion = calcularDistribucionCategorias(registros);
    const horaPico = detectarHoraPico(consumoHorario);

    let faseA = 0;
    let faseB = 0;
    for (const r of registros) {
      if (r.nombre_fase === 'Fase a') faseA += r.consumo_kwh;
      else if (r.nombre_fase === 'Fase b') faseB += r.consumo_kwh;
      else {
        faseA += r.consumo_kwh / 2;
        faseB += r.consumo_kwh / 2;
      }
    }

    const balance = calcularBalanceFases(faseA, faseB);
    const estado = clasificarEstadoSistema(totalKwh);

    const equipoMax = registros.reduce<typeof registros[number] | null>(
      (max, r) => (!max || r.consumo_kwh > max.consumo_kwh ? r : max),
      null
    );

    const recomendaciones = generarRecomendaciones({
      distribucion,
      balance,
      estado,
      hora_pico: horaPico,
    });

    res.json({
      fecha,
      total_kwh: totalKwh,
      total_bs: Number((totalKwh * tarifa).toFixed(2)),
      tarifa,
      hora_pico: horaPico,
      equipo_mayor_consumo: equipoMax?.nombre_equipo || 'N/A',
      estado_sistema: estado,
      consumo_horario: consumoHorario,
      distribucion_categorias: distribucion,
      balance_fases: {
        fase_a_kwh: Number(faseA.toFixed(3)),
        fase_b_kwh: Number(faseB.toFixed(3)),
        desbalance: balance.desbalance,
      },
      recomendaciones,
      registros: registros.map((r) => ({
        id: r.id_registro,
        id_equipo: r.id_equipo,
        equipo: r.nombre_equipo,
        habitacion: r.nombre_habitacion,
        categoria: r.nombre_categoria.trim(),
        hora_inicio: r.hora_inicio,
        hora_fin: r.hora_fin,
        minutos_activo: r.minutos_activo,
        consumo_kwh: r.consumo_kwh,
        potencia_w: r.potencia_w,
        fase: r.nombre_fase,
        costo_bs: Number((r.consumo_kwh * tarifa).toFixed(2)),
      })),
    });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/historial/registro ───────────────────────────────
export const crearRegistro = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const {
      id_equipo,
      fecha,
      hora_inicio,
      hora_fin,
      minutos_activo,
      consumo_kwh,
    } = req.body;

    // Anti-IDOR: validar que el equipo pertenezca a la vivienda del usuario
    const equipo = await prisma.equipo.findFirst({
      where: { id_equipo, habitacion: { id_vivienda: viviendaId } },
      select: { id_equipo: true },
    });

    if (!equipo) {
      res.status(403).json({
        mensaje: 'El equipo seleccionado no pertenece a su vivienda',
      });
      return;
    }

    const fechaBase = fecha.slice(0, 10);
    const nuevo = await prisma.registroConsumo.create({
      data: {
        id_equipo,
        fecha: parseDateOnly(fechaBase),
        hora_inicio: parseFechaHora(fechaBase, hora_inicio),
        hora_fin: parseFechaHora(fechaBase, hora_fin),
        minutos_activo: minutos_activo || '00:00:00',
        consumo_kwh,
      },
    });

    registrarAuditoria({
      accion: 'REGISTRO_CONSUMO_CREADO',
      recurso: 'registros_consumo',
      recursoId: nuevo.id_registro,
      detalles: { id_equipo, fecha: fechaBase, consumo_kwh },
    });

    res.status(201).json({
      mensaje: 'Registro creado exitosamente',
      id: nuevo.id_registro,
    });
  } catch (error) {
    next(error);
  }
};

// ─── PUT /api/historial/registro/:id ────────────────────────────
export const actualizarRegistro = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const id = Number(req.params.id);
    const {
      id_equipo,
      fecha,
      hora_inicio,
      hora_fin,
      minutos_activo,
      consumo_kwh,
    } = req.body;

    const actual = await prisma.registroConsumo.findFirst({
      where: {
        id_registro: id,
        equipo: { habitacion: { id_vivienda: viviendaId } },
      },
      select: { id_registro: true, fecha: true },
    });

    if (!actual) {
      res.status(404).json({ mensaje: 'Registro no encontrado en su vivienda' });
      return;
    }

    if (id_equipo !== undefined) {
      const equipoDestino = await prisma.equipo.findFirst({
        where: { id_equipo, habitacion: { id_vivienda: viviendaId } },
        select: { id_equipo: true },
      });
      if (!equipoDestino) {
        res.status(403).json({
          mensaje: 'El equipo destino no pertenece a su vivienda',
        });
        return;
      }
    }

    const fechaBase = (fecha || actual.fecha.toISOString()).slice(0, 10);

    await prisma.registroConsumo.update({
      where: { id_registro: id },
      data: {
        ...(id_equipo !== undefined ? { id_equipo } : {}),
        ...(hora_inicio !== undefined
          ? { hora_inicio: parseFechaHora(fechaBase, hora_inicio) }
          : {}),
        ...(hora_fin !== undefined
          ? { hora_fin: parseFechaHora(fechaBase, hora_fin) }
          : {}),
        ...(minutos_activo !== undefined ? { minutos_activo } : {}),
        ...(consumo_kwh !== undefined ? { consumo_kwh } : {}),
      },
    });

    registrarAuditoria({
      accion: 'REGISTRO_CONSUMO_ACTUALIZADO',
      recurso: 'registros_consumo',
      recursoId: id,
      detalles: { id_equipo, consumo_kwh },
    });

    res.json({ mensaje: 'Registro actualizado exitosamente' });
  } catch (error) {
    next(error);
  }
};

// ─── DELETE /api/historial/registro/:id ─────────────────────────
export const eliminarRegistro = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const id = Number(req.params.id);

    const actual = await prisma.registroConsumo.findFirst({
      where: {
        id_registro: id,
        equipo: { habitacion: { id_vivienda: viviendaId } },
      },
      select: { id_registro: true },
    });

    if (!actual) {
      res.status(404).json({ mensaje: 'Registro no encontrado en su vivienda' });
      return;
    }

    await prisma.registroConsumo.delete({
      where: { id_registro: id },
    });

    registrarAuditoria({
      accion: 'REGISTRO_CONSUMO_ELIMINADO',
      recurso: 'registros_consumo',
      recursoId: id,
    });

    res.json({ mensaje: 'Registro eliminado exitosamente' });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/historial/equipos ─────────────────────────────────
export const getEquiposParaRegistro = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;

    const equipos = await prisma.equipo.findMany({
      where: { habitacion: { id_vivienda: viviendaId } },
      select: {
        id_equipo: true,
        nombre_equipo: true,
        potencia_w: true,
        habitacion: { select: { nombre: true } },
      },
      orderBy: [
        { habitacion: { nombre: 'asc' } },
        { nombre_equipo: 'asc' },
      ],
    });

    res.json(
      equipos.map((e) => ({
        id_equipo: e.id_equipo,
        nombre_equipo: e.nombre_equipo,
        potencia_w: e.potencia_w,
        nombre_habitacion: e.habitacion.nombre,
      }))
    );
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/historial/consumo-diario/:fecha ───────────────────
export const getConsumoDiario = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const fecha = String(req.params.fecha);
    const fechaDate = parseDateOnly(fecha);

    const registro = await prisma.consumoDiario.findUnique({
      where: {
        id_vivienda_fecha: {
          id_vivienda: viviendaId,
          fecha: fechaDate,
        },
      },
    });

    if (!registro) {
      res.json(null);
      return;
    }

    res.json({
      id_consumo_diario: registro.id_consumo_diario,
      id_vivienda: registro.id_vivienda,
      fecha: registro.fecha.toISOString().slice(0, 10),
      total_kwh: Number(registro.total_kwh ?? 0),
      tarifa_bs: Number(registro.tarifa_bs ?? 0),
      tasa_dolar: registro.tasa_dolar !== null ? Number(registro.tasa_dolar) : 0,
      costo_bs: Number(registro.costo_bs ?? 0),
      costo_usd: registro.costo_usd !== null ? Number(registro.costo_usd) : 0,
      fase_a_kwh: Number(registro.fase_a_kwh ?? 0),
      fase_b_kwh: Number(registro.fase_b_kwh ?? 0),
      categoria_mayor_consumo: registro.categoria_mayor_consumo,
      equipo_mayor_consumo: registro.equipo_mayor_consumo,
      creado_en: registro.creado_en.toISOString(),
    });
  } catch (error) {
    next(error);
  }
};

// ─── PUT /api/historial/consumo-diario/:fecha ───────────────────
export const actualizarConsumoDiario = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const fecha = String(req.params.fecha);
    const fechaDate = parseDateOnly(fecha);
    const {
      total_kwh,
      tarifa_bs,
      tasa_dolar,
      categoria_mayor_consumo,
      equipo_mayor_consumo,
    } = req.body;

    const existente = await prisma.consumoDiario.findUnique({
      where: {
        id_vivienda_fecha: {
          id_vivienda: viviendaId,
          fecha: fechaDate,
        },
      },
    });

    const finalTotalKwh =
      total_kwh !== undefined ? total_kwh : Number(existente?.total_kwh ?? 0);
    const finalTarifaBs =
      tarifa_bs !== undefined ? tarifa_bs : Number(existente?.tarifa_bs ?? 9.5);
    const finalTasaDolar =
      tasa_dolar !== undefined
        ? tasa_dolar
        : existente?.tasa_dolar !== null && existente?.tasa_dolar !== undefined
        ? Number(existente.tasa_dolar)
        : null;

    const costoBs = Number((finalTotalKwh * finalTarifaBs).toFixed(2));
    const costoUsd =
      finalTasaDolar && finalTasaDolar > 0
        ? Number((costoBs / finalTasaDolar).toFixed(2))
        : Number(existente?.costo_usd ?? 0);

    await prisma.consumoDiario.upsert({
      where: {
        id_vivienda_fecha: {
          id_vivienda: viviendaId,
          fecha: fechaDate,
        },
      },
      update: {
        total_kwh: finalTotalKwh,
        tarifa_bs: finalTarifaBs,
        tasa_dolar: finalTasaDolar,
        costo_bs: costoBs,
        costo_usd: costoUsd,
        ...(categoria_mayor_consumo !== undefined
          ? { categoria_mayor_consumo }
          : {}),
        ...(equipo_mayor_consumo !== undefined ? { equipo_mayor_consumo } : {}),
      },
      create: {
        id_vivienda: viviendaId,
        fecha: fechaDate,
        total_kwh: finalTotalKwh,
        tarifa_bs: finalTarifaBs,
        tasa_dolar: finalTasaDolar,
        costo_bs: costoBs,
        costo_usd: costoUsd,
        fase_a_kwh: 0,
        fase_b_kwh: 0,
        categoria_mayor_consumo: categoria_mayor_consumo || '',
        equipo_mayor_consumo: equipo_mayor_consumo || '',
      },
    });

    invalidarCacheTarifa(viviendaId);
    registrarAuditoria({
      accion: 'CONSUMO_DIARIO_ACTUALIZADO',
      recurso: 'consumo_diario',
      recursoId: `${viviendaId}:${fecha}`,
      detalles: { total_kwh: finalTotalKwh, tarifa_bs: finalTarifaBs },
    });

    res.json({ mensaje: 'Consumo diario actualizado correctamente' });
  } catch (error) {
    next(error);
  }
};
