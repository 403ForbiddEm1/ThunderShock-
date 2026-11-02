// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Cuadro de Cargas            ║
// ║  CRUD de equipos + totales eléctricos                       ║
// ╚══════════════════════════════════════════════════════════════╝

import { Request, Response } from 'express';
import pool from '../config/db';
import { calcularBalanceFases } from '../utils/calculosElectricos';

// ─── GET /api/cuadro-cargas ─────────────────────────────────────
export const getCuadroCargas = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        e.id_equipo, e.nombre_equipo, e.potencia_w, e.voltaje, 
        e.corriente_a, e.activo, e.id_habitacion, e.referencia,
        c.nombre_categoria,
        f.nombre_fase,
        h.nombre AS nombre_habitacion
      FROM equipos e
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = 1
      ORDER BY h.id_habitacion, c.nombre_categoria, e.nombre_equipo
    `);

    const equipos = rows as any[];

    const habMap = new Map<number, any>();
    let totalFaseA = 0, totalFaseB = 0;
    let totalWattsGeneral = 0, totalAmperiosGeneral = 0;

    equipos.forEach((e: any) => {
      if (!habMap.has(e.id_habitacion)) {
        habMap.set(e.id_habitacion, {
          habitacion_id: String(e.id_habitacion),
          habitacion_nombre: e.nombre_habitacion,
          equipos: [],
          total_watts: 0,
          total_amperios: 0,
          fase_a_watts: 0,
          fase_b_watts: 0,
        });
      }

      const hab = habMap.get(e.id_habitacion)!;
      hab.equipos.push({
        id: String(e.id_equipo),
        categoria: e.nombre_categoria.trim(),
        equipo: e.nombre_equipo,
        fase: e.nombre_fase.replace('Fase ', '').toUpperCase(),
        voltaje: e.voltaje,
        watts: e.potencia_w,
        amperios: parseFloat(e.corriente_a),
        referencia: e.referencia || '',
        activo: e.activo === 1,
      });

      hab.total_watts += e.potencia_w;
      hab.total_amperios += parseFloat(e.corriente_a);
      totalWattsGeneral += e.potencia_w;
      totalAmperiosGeneral += parseFloat(e.corriente_a);

      if (e.nombre_fase === 'Fase a') {
        hab.fase_a_watts += e.potencia_w;
        totalFaseA += e.potencia_w;
      } else if (e.nombre_fase === 'Fase b') {
        hab.fase_b_watts += e.potencia_w;
        totalFaseB += e.potencia_w;
      } else {
        hab.fase_a_watts += e.potencia_w / 2;
        hab.fase_b_watts += e.potencia_w / 2;
        totalFaseA += e.potencia_w / 2;
        totalFaseB += e.potencia_w / 2;
      }
    });

    const habitaciones = Array.from(habMap.values()).map((h) => {
      const balance = calcularBalanceFases(h.fase_a_watts / 1000, h.fase_b_watts / 1000);
      return {
        ...h,
        total_amperios: parseFloat(h.total_amperios.toFixed(2)),
        fase_a_watts: Math.round(h.fase_a_watts),
        fase_b_watts: Math.round(h.fase_b_watts),
        desbalance_porcentaje: balance.desbalance,
      };
    });

    const balanceGeneral = calcularBalanceFases(totalFaseA / 1000, totalFaseB / 1000);

    res.json({
      habitaciones,
      totales: {
        potencia_total_w: totalWattsGeneral,
        potencia_total_kw: parseFloat((totalWattsGeneral / 1000).toFixed(3)),
        amperios_totales: parseFloat(totalAmperiosGeneral.toFixed(2)),
        fase_a_w: Math.round(totalFaseA),
        fase_a_a: parseFloat((totalFaseA / 120).toFixed(2)),
        fase_b_w: Math.round(totalFaseB),
        fase_b_a: parseFloat((totalFaseB / 120).toFixed(2)),
        desbalance_porcentaje: balanceGeneral.desbalance,
      },
    });
  } catch (error) {
    console.error('Error en cuadro-cargas:', error);
    res.status(500).json({ mensaje: 'Error al obtener cuadro de cargas' });
  }
};

// ─── GET /api/cuadro-cargas/:habitacionId ───────────────────────
export const getCuadroCargasHabitacion = async (req: Request, res: Response): Promise<void> => {
  try {
    const { habitacionId } = req.params;

    const [rows] = await pool.query(`
      SELECT 
        e.id_equipo, e.nombre_equipo, e.potencia_w, e.voltaje, 
        e.corriente_a, e.activo, e.referencia,
        c.nombre_categoria,
        f.nombre_fase,
        h.nombre AS nombre_habitacion, h.id_habitacion
      FROM equipos e
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_habitacion = ?
      ORDER BY c.nombre_categoria, e.nombre_equipo`,
      [habitacionId]
    );

    const equipos = rows as any[];

    if (equipos.length === 0) {
      res.status(404).json({ mensaje: 'Habitación no encontrada o sin equipos' });
      return;
    }

    let totalWatts = 0, totalAmperios = 0;
    let faseAW = 0, faseBW = 0;

    const equiposFormateados = equipos.map((e: any) => {
      totalWatts += e.potencia_w;
      totalAmperios += parseFloat(e.corriente_a);
      if (e.nombre_fase === 'Fase a') faseAW += e.potencia_w;
      else if (e.nombre_fase === 'Fase b') faseBW += e.potencia_w;
      else { faseAW += e.potencia_w / 2; faseBW += e.potencia_w / 2; }
      return {
        id: String(e.id_equipo),
        categoria: e.nombre_categoria.trim(),
        equipo: e.nombre_equipo,
        fase: e.nombre_fase.replace('Fase ', '').toUpperCase(),
        voltaje: e.voltaje,
        watts: e.potencia_w,
        amperios: parseFloat(e.corriente_a),
        referencia: e.referencia || '',
        activo: e.activo === 1,
      };
    });

    const balance = calcularBalanceFases(faseAW / 1000, faseBW / 1000);

    res.json({
      habitacion_id: String(equipos[0].id_habitacion),
      habitacion_nombre: equipos[0].nombre_habitacion,
      equipos: equiposFormateados,
      total_watts: totalWatts,
      total_amperios: parseFloat(totalAmperios.toFixed(2)),
      fase_a_watts: Math.round(faseAW),
      fase_b_watts: Math.round(faseBW),
      desbalance_porcentaje: balance.desbalance,
    });
  } catch (error) {
    console.error('Error en cuadro-cargas habitación:', error);
    res.status(500).json({ mensaje: 'Error al obtener cuadro de cargas' });
  }
};

// ─── POST /api/cuadro-cargas/equipos ────────────────────────────
export const crearEquipo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre_equipo, potencia_w, voltaje, corriente_a, referencia, id_categoria, id_habitacion, id_fase } = req.body;

    if (!nombre_equipo || !potencia_w || !voltaje || !corriente_a || !id_categoria || !id_habitacion || !id_fase) {
      res.status(400).json({ mensaje: 'Faltan campos obligatorios' });
      return;
    }

    const [result] = await pool.query(
      `INSERT INTO equipos (nombre_equipo, potencia_w, voltaje, corriente_a, referencia, id_categoria, id_habitacion, id_fase, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [nombre_equipo, potencia_w, voltaje, corriente_a, referencia || null, id_categoria, id_habitacion, id_fase]
    );

    res.status(201).json({
      mensaje: 'Equipo creado exitosamente',
      id: (result as any).insertId,
    });
  } catch (error) {
    console.error('Error al crear equipo:', error);
    res.status(500).json({ mensaje: 'Error al crear equipo' });
  }
};

// ─── PUT /api/cuadro-cargas/equipos/:id ─────────────────────────
export const actualizarEquipo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { nombre_equipo, potencia_w, voltaje, corriente_a, referencia, id_categoria, id_fase } = req.body;

    // CORRECCIÓN: referencia se actualiza directamente (puede ser null para borrarla)
    const [result] = await pool.query(
      `UPDATE equipos SET 
        nombre_equipo = COALESCE(?, nombre_equipo),
        potencia_w = COALESCE(?, potencia_w),
        voltaje = COALESCE(?, voltaje),
        corriente_a = COALESCE(?, corriente_a),
        referencia = ?,
        id_categoria = COALESCE(?, id_categoria),
        id_fase = COALESCE(?, id_fase)
      WHERE id_equipo = ?`,
      [nombre_equipo, potencia_w, voltaje, corriente_a, referencia || null, id_categoria, id_fase, id]
    );

    if ((result as any).affectedRows === 0) {
      res.status(404).json({ mensaje: 'Equipo no encontrado' });
      return;
    }

    res.json({ mensaje: 'Equipo actualizado exitosamente' });
  } catch (error) {
    console.error('Error al actualizar equipo:', error);
    res.status(500).json({ mensaje: 'Error al actualizar equipo' });
  }
};

// ─── DELETE /api/cuadro-cargas/equipos/:id ──────────────────────
export const eliminarEquipo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM registros_consumo WHERE id_equipo = ?', [id]);
    await pool.query('DELETE FROM equipos WHERE id_equipo = ?', [id]);
    res.json({ mensaje: 'Equipo eliminado exitosamente' });
  } catch (error) {
    console.error('Error al eliminar equipo:', error);
    res.status(500).json({ mensaje: 'Error al eliminar equipo' });
  }
};

// ─── PUT /api/cuadro-cargas/tarifa ──────────────────────────────
export const actualizarTarifa = async (req: Request, res: Response): Promise<void> => {
  try {
    // CORRECCIÓN: ahora también recibe tasa_dolar para calcular costo_usd
    const { tarifa_bs_kwh, tasa_dolar } = req.body;

    if (tarifa_bs_kwh === undefined || tarifa_bs_kwh <= 0) {
      res.status(400).json({ mensaje: 'Tarifa inválida' });
      return;
    }

    const hoy = new Date().toISOString().slice(0, 10);
    const tasaDolar = tasa_dolar && tasa_dolar > 0 ? parseFloat(tasa_dolar) : null;

    const [existing] = await pool.query(
      'SELECT id_consumo_diario FROM consumo_diario WHERE fecha = ? AND id_vivienda = 1',
      [hoy]
    );

    if ((existing as any[]).length > 0) {
      await pool.query(
        `UPDATE consumo_diario SET 
          tarifa_bs = ?,
          tasa_dolar = COALESCE(?, tasa_dolar),
          costo_bs = total_kwh * ?,
          costo_usd = CASE WHEN ? > 0 THEN total_kwh * ? / ? ELSE costo_usd END
        WHERE fecha = ? AND id_vivienda = 1`,
        [tarifa_bs_kwh, tasaDolar, tarifa_bs_kwh, tasaDolar || 0, tarifa_bs_kwh, tasaDolar || 1, hoy]
      );
    } else {
      await pool.query(
        `INSERT INTO consumo_diario 
          (id_vivienda, fecha, total_kwh, tarifa_bs, tasa_dolar, costo_bs, costo_usd, fase_a_kwh, fase_b_kwh, categoria_mayor_consumo, equipo_mayor_consumo) 
        VALUES (1, ?, 0, ?, ?, 0, 0, 0, 0, '', '')`,
        [hoy, tarifa_bs_kwh, tasaDolar]
      );
    }

    res.json({ 
      mensaje: `Tarifa actualizada a ${tarifa_bs_kwh} Bs/kWh${tasaDolar ? ` · Tasa BCV: ${tasaDolar} Bs/$` : ''}` 
    });
  } catch (error) {
    console.error('Error al actualizar tarifa:', error);
    res.status(500).json({ mensaje: 'Error al actualizar tarifa' });
  }
};

// ─── GET /api/cuadro-cargas/categorias ──────────────────────────
export const getCategorias = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await pool.query('SELECT * FROM categorias ORDER BY nombre_categoria');
    res.json(rows);
  } catch (error) {
    console.error('Error al obtener categorías:', error);
    res.status(500).json({ mensaje: 'Error al obtener categorías' });
  }
};

// ─── GET /api/cuadro-cargas/fases ───────────────────────────────
export const getFases = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await pool.query('SELECT * FROM fases ORDER BY id_fase');
    res.json(rows);
  } catch (error) {
    console.error('Error al obtener fases:', error);
    res.status(500).json({ mensaje: 'Error al obtener fases' });
  }
};