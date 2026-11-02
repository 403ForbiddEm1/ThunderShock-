// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Historial                   ║
// ║  Consultas mensuales/diarias + CRUD de registros            ║
// ╚══════════════════════════════════════════════════════════════╝

import { Request, Response } from 'express';
import pool from '../config/db';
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
import type { RegistroConsumoCompleto } from '../types';

// ─── GET /api/historial?fecha=YYYY-MM ───────────────────────────
export const getHistorial = async (req: Request, res: Response): Promise<void> => {
  try {
    const fecha = (req.query.fecha as string) || new Date().toISOString().slice(0, 7);
    const [anio, mes] = fecha.split('-').map(Number);

    const [rows] = await pool.query(
      `SELECT 
        DATE(rc.fecha) AS dia,
        SUM(rc.consumo_kwh) AS total_kwh
      FROM registros_consumo rc
      JOIN equipos e ON rc.id_equipo = e.id_equipo
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = 1
        AND YEAR(rc.fecha) = ?
        AND MONTH(rc.fecha) = ?
      GROUP BY DATE(rc.fecha)
      ORDER BY dia`,
      [anio, mes]
    );

    const registrosDiarios = rows as any[];

    const totalKwh = registrosDiarios.reduce((s: number, r: any) => s + parseFloat(r.total_kwh), 0);
    const diasConDatos = registrosDiarios.length;
    const promedio = promedioConsumo(totalKwh, diasConDatos);
    const maxDia = registrosDiarios.reduce((max: number, r: any) => Math.max(max, parseFloat(r.total_kwh)), 0);

    let tarifa = 9.50;
    const [tarifaRows] = await pool.query(
      'SELECT tarifa_bs, costo_bs, total_kwh FROM consumo_diario WHERE total_kwh > 0 ORDER BY fecha DESC LIMIT 1'
    );
    const tarifaArr = tarifaRows as any[];
    if (tarifaArr.length > 0) {
      if (tarifaArr[0].tarifa_bs > 0) tarifa = parseFloat(tarifaArr[0].tarifa_bs);
      else if (tarifaArr[0].costo_bs > 0 && tarifaArr[0].total_kwh > 0)
        tarifa = tarifaArr[0].costo_bs / tarifaArr[0].total_kwh;
    }

    const diasEnMes = new Date(anio, mes, 0).getDate();
    const dias = [];

    for (let d = 1; d <= diasEnMes; d++) {
      const registro = registrosDiarios.find((r: any) => {
        const diaReg = new Date(r.dia).getDate();
        return diaReg === d;
      });
      const kwh = registro ? parseFloat(registro.total_kwh) : 0;
      const costo = parseFloat((kwh * tarifa).toFixed(2));

      let nivel: 'sin_datos' | 'bajo' | 'medio' | 'alto' = 'sin_datos';
      if (kwh > 0) {
        if (kwh < promedio * 0.7) nivel = 'bajo';
        else if (kwh < promedio * 1.3) nivel = 'medio';
        else nivel = 'alto';
      }
      dias.push({ dia: d, kwh: parseFloat(kwh.toFixed(3)), costo, nivel });
    }

    const semanas: { semana: string; promedio: number }[] = [];
    for (let s = 0; s < Math.ceil(diasEnMes / 7); s++) {
      const diasSemana = dias.slice(s * 7, (s + 1) * 7);
      const diasConConsumo = diasSemana.filter((d) => d.kwh > 0);
      const promSemana = diasConConsumo.length > 0
        ? diasConConsumo.reduce((sum, d) => sum + d.kwh, 0) / diasConConsumo.length
        : 0;
      semanas.push({ semana: `Semana ${s + 1}`, promedio: parseFloat(promSemana.toFixed(2)) });
    }

    res.json({
      anio, mes, dias,
      total_kwh: parseFloat(totalKwh.toFixed(3)),
      promedio_diario: promedio,
      max_dia: parseFloat(maxDia.toFixed(3)),
      total_costo: parseFloat((totalKwh * tarifa).toFixed(2)),
      tarifa, semanas,
    });
  } catch (error) {
    console.error('Error en historial:', error);
    res.status(500).json({ mensaje: 'Error al obtener historial' });
  }
};

// ─── GET /api/historial/mensual ─────────────────────────────────
export const getHistorialMensual = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        DATE_FORMAT(rc.fecha, '%Y-%m') AS mes,
        SUM(rc.consumo_kwh) AS kwh
      FROM registros_consumo rc
      JOIN equipos e ON rc.id_equipo = e.id_equipo
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = 1
      GROUP BY DATE_FORMAT(rc.fecha, '%Y-%m')
      ORDER BY mes DESC
      LIMIT 12
    `);
    const meses = (rows as any[]).map((r: any) => ({
      mes: r.mes,
      kwh: parseFloat(parseFloat(r.kwh).toFixed(3)),
    }));
    res.json(meses);
  } catch (error) {
    console.error('Error en historial mensual:', error);
    res.status(500).json({ mensaje: 'Error al obtener historial mensual' });
  }
};

// ─── GET /api/historial/dia/:fecha ──────────────────────────────
export const getHistorialDia = async (req: Request, res: Response): Promise<void> => {
  try {
    const { fecha } = req.params;

    const [rows] = await pool.query(
      `SELECT 
        rc.id_registro, rc.id_equipo, rc.fecha, rc.hora_inicio, rc.hora_fin,
        rc.minutos_activo, rc.consumo_kwh,
        e.nombre_equipo, e.potencia_w, e.voltaje, e.corriente_a, e.id_fase,
        c.nombre_categoria,
        f.nombre_fase,
        h.nombre AS nombre_habitacion, h.id_habitacion
      FROM registros_consumo rc
      JOIN equipos e ON rc.id_equipo = e.id_equipo
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE DATE(rc.fecha) = ?
      ORDER BY rc.hora_inicio`,
      [fecha]
    );

    const registros = rows as RegistroConsumoCompleto[];
    const totalKwh = calcularConsumoTotal(registros);

    let tarifa = 9.50;
    const [tarifaRows] = await pool.query(
      'SELECT tarifa_bs, costo_bs, total_kwh FROM consumo_diario WHERE total_kwh > 0 ORDER BY fecha DESC LIMIT 1'
    );
    const tarifaArr = tarifaRows as any[];
    if (tarifaArr.length > 0) {
      if (tarifaArr[0].tarifa_bs > 0) tarifa = parseFloat(tarifaArr[0].tarifa_bs);
      else if (tarifaArr[0].costo_bs > 0 && tarifaArr[0].total_kwh > 0)
        tarifa = tarifaArr[0].costo_bs / tarifaArr[0].total_kwh;
    }

    const consumoHorario = consumoPorHora(registros);
    const distribucion = calcularDistribucionCategorias(registros);
    const horaPico = detectarHoraPico(consumoHorario);

    // CORRECCIÓN: parseFloat en consumo_kwh que MySQL devuelve como string
    let faseA = 0, faseB = 0;
    registros.forEach((r: any) => {
      const kwh = parseFloat(r.consumo_kwh);
      if (r.nombre_fase === 'Fase a') faseA += kwh;
      else if (r.nombre_fase === 'Fase b') faseB += kwh;
      else { faseA += kwh / 2; faseB += kwh / 2; }
    });

    const balance = calcularBalanceFases(faseA, faseB);
    const estado = clasificarEstadoSistema(totalKwh);

    const equipoMax = registros.reduce(
      (max: any, r: any) => (parseFloat(r.consumo_kwh) > parseFloat(max?.consumo_kwh || 0) ? r : max),
      null
    );

    const recomendaciones = generarRecomendaciones({ distribucion, balance, estado, hora_pico: horaPico });

    res.json({
      fecha,
      total_kwh: totalKwh,
      total_bs: parseFloat((totalKwh * tarifa).toFixed(2)),
      tarifa,
      hora_pico: horaPico,
      equipo_mayor_consumo: equipoMax?.nombre_equipo || 'N/A',
      estado_sistema: estado,
      consumo_horario: consumoHorario,
      distribucion_categorias: distribucion,
      balance_fases: {
        fase_a_kwh: parseFloat(faseA.toFixed(3)),
        fase_b_kwh: parseFloat(faseB.toFixed(3)),
        desbalance: balance.desbalance,
      },
      recomendaciones,
      registros: registros.map((r: any) => ({
        id: r.id_registro,
        id_equipo: r.id_equipo,
        equipo: r.nombre_equipo,
        habitacion: r.nombre_habitacion,
        categoria: r.nombre_categoria.trim(),
        hora_inicio: r.hora_inicio,
        hora_fin: r.hora_fin,
        minutos_activo: r.minutos_activo,
        consumo_kwh: parseFloat(r.consumo_kwh),
        potencia_w: r.potencia_w,
        fase: r.nombre_fase,
        costo_bs: parseFloat((parseFloat(r.consumo_kwh) * tarifa).toFixed(2)),
      })),
    });
  } catch (error) {
    console.error('Error en historial día:', error);
    res.status(500).json({ mensaje: 'Error al obtener detalle del día' });
  }
};

// ─── POST /api/historial/registro ───────────────────────────────
export const crearRegistro = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id_equipo, fecha, hora_inicio, hora_fin, minutos_activo, consumo_kwh } = req.body;
    if (!id_equipo || !fecha || !hora_inicio || !hora_fin || consumo_kwh === undefined) {
      res.status(400).json({ mensaje: 'Faltan campos obligatorios' });
      return;
    }
    const [result] = await pool.query(
      `INSERT INTO registros_consumo (id_equipo, fecha, hora_inicio, hora_fin, minutos_activo, consumo_kwh) VALUES (?, ?, ?, ?, ?, ?)`,
      [id_equipo, fecha, hora_inicio, hora_fin, minutos_activo || '00:00:00', consumo_kwh]
    );
    res.status(201).json({ mensaje: 'Registro creado exitosamente', id: (result as any).insertId });
  } catch (error) {
    console.error('Error al crear registro:', error);
    res.status(500).json({ mensaje: 'Error al crear registro' });
  }
};

// ─── PUT /api/historial/registro/:id ────────────────────────────
export const actualizarRegistro = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { id_equipo, hora_inicio, hora_fin, minutos_activo, consumo_kwh } = req.body;
    await pool.query(
      `UPDATE registros_consumo SET 
        id_equipo = COALESCE(?, id_equipo),
        hora_inicio = COALESCE(?, hora_inicio),
        hora_fin = COALESCE(?, hora_fin),
        minutos_activo = COALESCE(?, minutos_activo),
        consumo_kwh = COALESCE(?, consumo_kwh)
      WHERE id_registro = ?`,
      [id_equipo, hora_inicio, hora_fin, minutos_activo, consumo_kwh, id]
    );
    res.json({ mensaje: 'Registro actualizado exitosamente' });
  } catch (error) {
    console.error('Error al actualizar registro:', error);
    res.status(500).json({ mensaje: 'Error al actualizar registro' });
  }
};

// ─── DELETE /api/historial/registro/:id ─────────────────────────
export const eliminarRegistro = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM registros_consumo WHERE id_registro = ?', [id]);
    res.json({ mensaje: 'Registro eliminado exitosamente' });
  } catch (error) {
    console.error('Error al eliminar registro:', error);
    res.status(500).json({ mensaje: 'Error al eliminar registro' });
  }
};

// ─── GET /api/historial/equipos ─────────────────────────────────
export const getEquiposParaRegistro = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await pool.query(`
      SELECT e.id_equipo, e.nombre_equipo, e.potencia_w, h.nombre AS nombre_habitacion
      FROM equipos e
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = 1
      ORDER BY h.nombre, e.nombre_equipo
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error al obtener equipos:', error);
    res.status(500).json({ mensaje: 'Error al obtener equipos' });
  }
};

// ─── GET /api/historial/consumo-diario/:fecha ───────────────────
export const getConsumoDiario = async (req: Request, res: Response): Promise<void> => {
  try {
    const { fecha } = req.params;
    const [rows] = await pool.query(
      `SELECT * FROM consumo_diario WHERE fecha = ? AND id_vivienda = 1 LIMIT 1`,
      [fecha]
    );
    const registros = rows as any[];
    if (registros.length === 0) {
      res.json(null);
      return;
    }
    res.json(registros[0]);
  } catch (error) {
    console.error('Error al obtener consumo diario:', error);
    res.status(500).json({ mensaje: 'Error al obtener consumo diario' });
  }
};

// ─── PUT /api/historial/consumo-diario/:fecha ───────────────────
export const actualizarConsumoDiario = async (req: Request, res: Response): Promise<void> => {
  try {
    const { fecha } = req.params;
    const { total_kwh, tarifa_bs, tasa_dolar, categoria_mayor_consumo, equipo_mayor_consumo } = req.body;

    const costo_bs = total_kwh && tarifa_bs ? parseFloat((total_kwh * tarifa_bs).toFixed(2)) : undefined;
    const costo_usd = costo_bs && tasa_dolar > 0 ? parseFloat((costo_bs / tasa_dolar).toFixed(2)) : undefined;

    const [existing] = await pool.query(
      'SELECT id_consumo_diario FROM consumo_diario WHERE fecha = ? AND id_vivienda = 1',
      [fecha]
    );

    if ((existing as any[]).length > 0) {
      await pool.query(
        `UPDATE consumo_diario SET
          total_kwh = COALESCE(?, total_kwh),
          tarifa_bs = COALESCE(?, tarifa_bs),
          tasa_dolar = COALESCE(?, tasa_dolar),
          costo_bs = COALESCE(?, costo_bs),
          costo_usd = COALESCE(?, costo_usd),
          categoria_mayor_consumo = COALESCE(?, categoria_mayor_consumo),
          equipo_mayor_consumo = COALESCE(?, equipo_mayor_consumo)
        WHERE fecha = ? AND id_vivienda = 1`,
        [total_kwh, tarifa_bs, tasa_dolar || null, costo_bs, costo_usd, 
         categoria_mayor_consumo, equipo_mayor_consumo, fecha]
      );
    } else {
      await pool.query(
        `INSERT INTO consumo_diario 
          (id_vivienda, fecha, total_kwh, tarifa_bs, tasa_dolar, costo_bs, costo_usd, fase_a_kwh, fase_b_kwh, categoria_mayor_consumo, equipo_mayor_consumo)
        VALUES (1, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
        [fecha, total_kwh || 0, tarifa_bs || 9.50, tasa_dolar || null,
         costo_bs || 0, costo_usd || 0, categoria_mayor_consumo || '', equipo_mayor_consumo || '']
      );
    }
    res.json({ mensaje: 'Consumo diario actualizado correctamente' });
  } catch (error) {
    console.error('Error al actualizar consumo diario:', error);
    res.status(500).json({ mensaje: 'Error al actualizar consumo diario' });
  }
};