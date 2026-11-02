// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Esquema (Mapa de Consumo)   ║
// ╚══════════════════════════════════════════════════════════════╝

import { Request, Response } from 'express';
import pool from '../config/db';
import { clasificarEstadoHabitacion } from '../utils/calculosElectricos';

// ─── GET /api/esquema ───────────────────────────────────────────
// Devuelve consumo por habitación para el mapa de calor
export const getEsquema = async (_req: Request, res: Response): Promise<void> => {
  try {
    // Consumo actual (equipos activos) por habitación
    const [rows] = await pool.query(`
      SELECT 
        h.id_habitacion,
        h.nombre,
        COALESCE(SUM(CASE WHEN e.activo = 1 THEN e.potencia_w ELSE 0 END), 0) / 1000 AS consumo_kw,
        COUNT(e.id_equipo) AS total_equipos,
        SUM(CASE WHEN e.activo = 1 THEN 1 ELSE 0 END) AS equipos_activos
      FROM habitaciones h
      LEFT JOIN equipos e ON h.id_habitacion = e.id_habitacion
      WHERE h.id_vivienda = 1
      GROUP BY h.id_habitacion, h.nombre
      ORDER BY h.id_habitacion
    `);

    const habitaciones = (rows as any[]).map((h) => {
      const consumo = parseFloat(parseFloat(h.consumo_kw).toFixed(3));
      return {
        id: String(h.id_habitacion),
        nombre: h.nombre,
        consumo_kw: consumo,
        estado: clasificarEstadoHabitacion(consumo),
        total_equipos: h.total_equipos,
        equipos_activos: h.equipos_activos || 0,
      };
    });

    // Calcular totales para el right panel
    const totalConsumo = habitaciones.reduce((s, h) => s + h.consumo_kw, 0);
    const zonaMaxConsumo = habitaciones.reduce(
      (max, h) => h.consumo_kw > max.consumo_kw ? h : max,
      { nombre: 'N/A', consumo_kw: 0 }
    );

    // Distribución porcentual
    const distribucion = habitaciones
      .filter(h => h.consumo_kw > 0)
      .map(h => ({
        nombre: h.nombre,
        porcentaje: totalConsumo > 0 ? parseFloat(((h.consumo_kw / totalConsumo) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.porcentaje - a.porcentaje);

    res.json({
      habitaciones,
      resumen: {
        consumo_total_kw: parseFloat(totalConsumo.toFixed(3)),
        zona_mayor_consumo: zonaMaxConsumo.nombre,
        zona_mayor_consumo_kw: zonaMaxConsumo.consumo_kw,
        distribucion,
      },
    });
  } catch (error) {
    console.error('Error en esquema:', error);
    res.status(500).json({ mensaje: 'Error al obtener datos del esquema' });
  }
};

// ─── GET /api/esquema/:habitacionId/equipos ─────────────────────
// Devuelve los equipos de una habitación (para el click simple → cuadro de cargas)
export const getEquiposHabitacion = async (req: Request, res: Response): Promise<void> => {
  try {
    const { habitacionId } = req.params;

    const [rows] = await pool.query(`
      SELECT 
        e.id_equipo, e.nombre_equipo, e.potencia_w, e.voltaje,
        e.corriente_a, e.activo, e.referencia,
        c.nombre_categoria,
        f.nombre_fase
      FROM equipos e
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      WHERE e.id_habitacion = ?
      ORDER BY c.nombre_categoria, e.nombre_equipo
    `, [habitacionId]);

    res.json(rows);
  } catch (error) {
    console.error('Error al obtener equipos de habitación:', error);
    res.status(500).json({ mensaje: 'Error al obtener equipos' });
  }
};
