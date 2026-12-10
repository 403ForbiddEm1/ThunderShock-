// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Esquema (Prisma ORM)         ║
// ║  Mapa de calor por habitación con aislamiento por vivienda   ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Response, NextFunction } from 'express';
import prisma from '../config/prisma';
import type { AuthRequest } from '../middlewares/auth.middleware';
import { clasificarEstadoHabitacion } from '../utils/calculosElectricos';

// ─── GET /api/esquema ───────────────────────────────────────────
export const getEsquema = async (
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
          select: {
            id_equipo: true,
            potencia_w: true,
            activo: true,
          },
        },
      },
    });

    const habitaciones = habitacionesDb.map((h) => {
      let activeCount = 0;
      let activeWatts = 0;

      for (const e of h.equipos) {
        if (e.activo) {
          activeCount++;
          activeWatts += e.potencia_w;
        }
      }

      const consumo = Number((activeWatts / 1000).toFixed(3));
      return {
        id: String(h.id_habitacion),
        nombre: h.nombre,
        consumo_kw: consumo,
        estado: clasificarEstadoHabitacion(consumo),
        total_equipos: h.equipos.length,
        equipos_activos: activeCount,
      };
    });

    const totalConsumo = habitaciones.reduce((s, h) => s + h.consumo_kw, 0);
    const zonaMaxConsumo = habitaciones.reduce(
      (max, h) => (h.consumo_kw > max.consumo_kw ? h : max),
      { nombre: 'N/A', consumo_kw: 0 }
    );

    const distribucion = habitaciones
      .filter((h) => h.consumo_kw > 0)
      .map((h) => ({
        nombre: h.nombre,
        porcentaje:
          totalConsumo > 0
            ? Number(((h.consumo_kw / totalConsumo) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.porcentaje - a.porcentaje);

    res.json({
      habitaciones,
      resumen: {
        consumo_total_kw: Number(totalConsumo.toFixed(3)),
        zona_mayor_consumo: zonaMaxConsumo.nombre,
        zona_mayor_consumo_kw: zonaMaxConsumo.consumo_kw,
        distribucion,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/esquema/:habitacionId/equipos ─────────────────────
export const getEquiposHabitacion = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendaId = req.viviendaId ?? 1;
    const habitacionId = Number(req.params.habitacionId);

    const equiposDb = await prisma.equipo.findMany({
      where: {
        id_habitacion: habitacionId,
        habitacion: { id_vivienda: viviendaId },
      },
      include: {
        categoria: { select: { nombre_categoria: true } },
        fase: { select: { nombre_fase: true } },
      },
      orderBy: [
        { categoria: { nombre_categoria: 'asc' } },
        { nombre_equipo: 'asc' },
      ],
    });

    const rows = equiposDb.map((e) => ({
      id_equipo: e.id_equipo,
      nombre_equipo: e.nombre_equipo,
      potencia_w: e.potencia_w,
      voltaje: e.voltaje,
      corriente_a: Number(e.corriente_a),
      activo: e.activo ? 1 : 0,
      referencia: e.referencia,
      nombre_categoria: e.categoria.nombre_categoria,
      nombre_fase: e.fase.nombre_fase,
    }));

    res.json(rows);
  } catch (error) {
    next(error);
  }
};
