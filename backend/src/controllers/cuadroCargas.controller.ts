// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Cuadro de Cargas (Prisma)    ║
// ║  CRUD de equipos con verificación de pertenencia (anti-IDOR),║
// ║  catálogos cacheados y upsert atómico de tarifa/tasa BCV     ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Response, NextFunction } from 'express';
import prisma from '../config/prisma';
import type { AuthRequest } from '../middlewares/auth.middleware';
import { calcularBalanceFases } from '../utils/calculosElectricos';
import { catalogCache } from '../utils/cache';
import { parseDateOnly } from '../utils/fechas';
import { invalidarCacheTarifa } from '../services/tarifa.service';
import { registrarAuditoria } from '../services/audit.service';

// ─── GET /api/cuadro-cargas ─────────────────────────────────────
export const getCuadroCargas = async (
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
          include: {
            categoria: { select: { nombre_categoria: true } },
            fase: { select: { nombre_fase: true } },
          },
          orderBy: [
            { categoria: { nombre_categoria: 'asc' } },
            { nombre_equipo: 'asc' },
          ],
        },
      },
    });

    let totalFaseA = 0;
    let totalFaseB = 0;
    let totalWattsGeneral = 0;
    let totalAmperiosGeneral = 0;

    const habitaciones = habitacionesDb
      .filter((h) => h.equipos.length > 0)
      .map((h) => {
        let totalWatts = 0;
        let totalAmperios = 0;
        let faseAWatts = 0;
        let faseBWatts = 0;

        const equipos = h.equipos.map((e) => {
          const amp = Number(e.corriente_a);
          totalWatts += e.potencia_w;
          totalAmperios += amp;
          totalWattsGeneral += e.potencia_w;
          totalAmperiosGeneral += amp;

          if (e.fase.nombre_fase === 'Fase a') {
            faseAWatts += e.potencia_w;
            totalFaseA += e.potencia_w;
          } else if (e.fase.nombre_fase === 'Fase b') {
            faseBWatts += e.potencia_w;
            totalFaseB += e.potencia_w;
          } else {
            faseAWatts += e.potencia_w / 2;
            faseBWatts += e.potencia_w / 2;
            totalFaseA += e.potencia_w / 2;
            totalFaseB += e.potencia_w / 2;
          }

          return {
            id: String(e.id_equipo),
            categoria: e.categoria.nombre_categoria.trim(),
            equipo: e.nombre_equipo,
            fase: e.fase.nombre_fase.replace('Fase ', '').toUpperCase(),
            voltaje: e.voltaje,
            watts: e.potencia_w,
            amperios: amp,
            referencia: e.referencia || '',
            activo: e.activo,
          };
        });

        const balance = calcularBalanceFases(faseAWatts / 1000, faseBWatts / 1000);

        return {
          habitacion_id: String(h.id_habitacion),
          habitacion_nombre: h.nombre,
          equipos,
          total_watts: totalWatts,
          total_amperios: Number(totalAmperios.toFixed(2)),
          fase_a_watts: Math.round(faseAWatts),
          fase_b_watts: Math.round(faseBWatts),
          desbalance_porcentaje: balance.desbalance,
        };
      });

    const balanceGeneral = calcularBalanceFases(totalFaseA / 1000, totalFaseB / 1000);

    res.json({
      habitaciones,
      totales: {
        potencia_total_w: totalWattsGeneral,
        potencia_total_kw: Number((totalWattsGeneral / 1000).toFixed(3)),
        amperios_totales: Number(totalAmperiosGeneral.toFixed(2)),
        fase_a_w: Math.round(totalFaseA),
        fase_a_a: Number((totalFaseA / 120).toFixed(2)),
        fase_b_w: Math.round(totalFaseB),
        fase_b_a: Number((totalFaseB / 120).toFixed(2)),
        desbalance_porcentaje: balanceGeneral.desbalance,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/cuadro-cargas/:habitacionId ───────────────────────
export const getCuadroCargasHabitacion = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const habitacionId = Number(req.params.habitacionId);

    const habitacion = await prisma.habitacion.findFirst({
      where: {
        id_habitacion: habitacionId,
        id_vivienda: viviendaId,
      },
      include: {
        equipos: {
          include: {
            categoria: { select: { nombre_categoria: true } },
            fase: { select: { nombre_fase: true } },
          },
          orderBy: [
            { categoria: { nombre_categoria: 'asc' } },
            { nombre_equipo: 'asc' },
          ],
        },
      },
    });

    if (!habitacion || habitacion.equipos.length === 0) {
      res.status(404).json({ mensaje: 'Habitación no encontrada o sin equipos' });
      return;
    }

    let totalWatts = 0;
    let totalAmperios = 0;
    let faseAW = 0;
    let faseBW = 0;

    const equiposFormateados = habitacion.equipos.map((e) => {
      const amp = Number(e.corriente_a);
      totalWatts += e.potencia_w;
      totalAmperios += amp;
      if (e.fase.nombre_fase === 'Fase a') faseAW += e.potencia_w;
      else if (e.fase.nombre_fase === 'Fase b') faseBW += e.potencia_w;
      else {
        faseAW += e.potencia_w / 2;
        faseBW += e.potencia_w / 2;
      }

      return {
        id: String(e.id_equipo),
        categoria: e.categoria.nombre_categoria.trim(),
        equipo: e.nombre_equipo,
        fase: e.fase.nombre_fase.replace('Fase ', '').toUpperCase(),
        voltaje: e.voltaje,
        watts: e.potencia_w,
        amperios: amp,
        referencia: e.referencia || '',
        activo: e.activo,
      };
    });

    const balance = calcularBalanceFases(faseAW / 1000, faseBW / 1000);

    res.json({
      habitacion_id: String(habitacion.id_habitacion),
      habitacion_nombre: habitacion.nombre,
      equipos: equiposFormateados,
      total_watts: totalWatts,
      total_amperios: Number(totalAmperios.toFixed(2)),
      fase_a_watts: Math.round(faseAW),
      fase_b_watts: Math.round(faseBW),
      desbalance_porcentaje: balance.desbalance,
    });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/cuadro-cargas/equipos ────────────────────────────
export const crearEquipo = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const {
      nombre_equipo,
      potencia_w,
      voltaje,
      corriente_a,
      referencia,
      id_categoria,
      id_habitacion,
      id_fase,
    } = req.body;

    // Anti-IDOR: verificar que la habitación pertenezca a la vivienda del usuario
    const hab = await prisma.habitacion.findFirst({
      where: { id_habitacion, id_vivienda: viviendaId },
      select: { id_habitacion: true },
    });

    if (!hab) {
      res.status(403).json({
        mensaje: 'La habitación indicada no pertenece a su vivienda',
      });
      return;
    }

    const nuevo = await prisma.equipo.create({
      data: {
        nombre_equipo,
        potencia_w,
        voltaje,
        corriente_a,
        referencia: referencia || null,
        id_categoria,
        id_habitacion,
        id_fase,
        activo: true,
        hora_encendido: new Date(),
      },
    });

    registrarAuditoria({
      accion: 'EQUIPO_CREADO',
      recurso: 'equipos',
      recursoId: nuevo.id_equipo,
      detalles: { nombre_equipo, potencia_w, id_habitacion },
    });

    res.status(201).json({
      mensaje: 'Equipo creado exitosamente',
      id: nuevo.id_equipo,
    });
  } catch (error) {
    next(error);
  }
};

// ─── PUT /api/cuadro-cargas/equipos/:id ─────────────────────────
export const actualizarEquipo = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const id = Number(req.params.id);
    const {
      nombre_equipo,
      potencia_w,
      voltaje,
      corriente_a,
      referencia,
      id_categoria,
      id_fase,
    } = req.body;

    const actual = await prisma.equipo.findFirst({
      where: { id_equipo: id, habitacion: { id_vivienda: viviendaId } },
      select: { id_equipo: true },
    });

    if (!actual) {
      res.status(404).json({ mensaje: 'Equipo no encontrado en su vivienda' });
      return;
    }

    await prisma.equipo.update({
      where: { id_equipo: id },
      data: {
        ...(nombre_equipo !== undefined ? { nombre_equipo } : {}),
        ...(potencia_w !== undefined ? { potencia_w } : {}),
        ...(voltaje !== undefined ? { voltaje } : {}),
        ...(corriente_a !== undefined ? { corriente_a } : {}),
        ...(referencia !== undefined ? { referencia: referencia || null } : {}),
        ...(id_categoria !== undefined ? { id_categoria } : {}),
        ...(id_fase !== undefined ? { id_fase } : {}),
      },
    });

    registrarAuditoria({
      accion: 'EQUIPO_ACTUALIZADO',
      recurso: 'equipos',
      recursoId: id,
      detalles: { nombre_equipo, potencia_w },
    });

    res.json({ mensaje: 'Equipo actualizado exitosamente' });
  } catch (error) {
    next(error);
  }
};

// ─── DELETE /api/cuadro-cargas/equipos/:id ──────────────────────
export const eliminarEquipo = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const id = Number(req.params.id);

    const actual = await prisma.equipo.findFirst({
      where: { id_equipo: id, habitacion: { id_vivienda: viviendaId } },
      select: { id_equipo: true, nombre_equipo: true },
    });

    if (!actual) {
      res.status(404).json({ mensaje: 'Equipo no encontrado en su vivienda' });
      return;
    }

    // onDelete: Cascade en Prisma elimina automáticamente sus registros_consumo en una sola operación
    await prisma.equipo.delete({
      where: { id_equipo: id },
    });

    registrarAuditoria({
      accion: 'EQUIPO_ELIMINADO',
      recurso: 'equipos',
      recursoId: id,
      detalles: { nombre_equipo: actual.nombre_equipo },
    });

    res.json({ mensaje: 'Equipo eliminado exitosamente' });
  } catch (error) {
    next(error);
  }
};

// ─── PUT /api/cuadro-cargas/tarifa ──────────────────────────────
export const actualizarTarifa = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const { tarifa_bs_kwh, tasa_dolar } = req.body;

    const hoyStr = new Date().toISOString().slice(0, 10);
    const hoyDate = parseDateOnly(hoyStr);
    const tasaDolar = tasa_dolar && tasa_dolar > 0 ? Number(tasa_dolar) : null;

    const existente = await prisma.consumoDiario.findUnique({
      where: {
        id_vivienda_fecha: {
          id_vivienda: viviendaId,
          fecha: hoyDate,
        },
      },
      select: { total_kwh: true, tasa_dolar: true, costo_usd: true },
    });

    const totalKwh = Number(existente?.total_kwh ?? 0);
    const tasaEfectiva = tasaDolar ?? (existente?.tasa_dolar ? Number(existente.tasa_dolar) : null);
    const costoBs = Number((totalKwh * tarifa_bs_kwh).toFixed(2));
    const costoUsd =
      tasaEfectiva && tasaEfectiva > 0
        ? Number((costoBs / tasaEfectiva).toFixed(2))
        : Number(existente?.costo_usd ?? 0);

    await prisma.consumoDiario.upsert({
      where: {
        id_vivienda_fecha: {
          id_vivienda: viviendaId,
          fecha: hoyDate,
        },
      },
      update: {
        tarifa_bs: tarifa_bs_kwh,
        ...(tasaDolar !== null ? { tasa_dolar: tasaDolar } : {}),
        costo_bs: costoBs,
        costo_usd: costoUsd,
      },
      create: {
        id_vivienda: viviendaId,
        fecha: hoyDate,
        total_kwh: 0,
        tarifa_bs: tarifa_bs_kwh,
        tasa_dolar: tasaDolar,
        costo_bs: 0,
        costo_usd: 0,
        fase_a_kwh: 0,
        fase_b_kwh: 0,
        categoria_mayor_consumo: '',
        equipo_mayor_consumo: '',
      },
    });

    invalidarCacheTarifa(viviendaId);

    registrarAuditoria({
      accion: 'TARIFA_ACTUALIZADA',
      recurso: 'consumo_diario',
      recursoId: `${viviendaId}:${hoyStr}`,
      detalles: { tarifa_bs_kwh, tasa_dolar: tasaDolar },
    });

    res.json({
      mensaje: `Tarifa actualizada a ${tarifa_bs_kwh} Bs/kWh${
        tasaDolar ? ` · Tasa BCV: ${tasaDolar} Bs/$` : ''
      }`,
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/cuadro-cargas/categorias ──────────────────────────
export const getCategorias = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const categorias = await catalogCache.getOrSet('catalog:categorias', () =>
      prisma.categoria.findMany({
        orderBy: { nombre_categoria: 'asc' },
      })
    );
    res.json(categorias);
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/cuadro-cargas/fases ───────────────────────────────
export const getFases = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const fases = await catalogCache.getOrSet('catalog:fases', () =>
      prisma.fase.findMany({
        orderBy: { id_fase: 'asc' },
      })
    );
    res.json(fases);
  } catch (error) {
    next(error);
  }
};
