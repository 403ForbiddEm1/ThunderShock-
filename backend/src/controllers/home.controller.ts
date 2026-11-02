// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador del Home (Dashboard)            ║
// ║  KPIs, Habitaciones, Toggle, Corte General, Desbalance      ║
// ╚══════════════════════════════════════════════════════════════╝
import { Request, Response } from 'express';
import pool from '../config/db';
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
import type { RegistroConsumoCompleto } from '../types';

const UMBRAL_DESBALANCE = 70;

function getIcono(categoria: string): string {
  const iconos: Record<string, string> = {
    climatizacion: 'Snowflake',
    Entretenimiento: 'Tv',
    'Carga/electronicos': 'Laptop',
    'Iluminacion ': 'Lightbulb',
    'Electrodomesticos ': 'Refrigerator',
    Otros: 'Plug',
  };
  return iconos[categoria] || 'Plug';
}

// ─── GET /api/dashboard ─────────────────────────────────────────
export const getDashboard = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [equiposRows] = await pool.query(`
      SELECT 
        e.id_equipo, e.nombre_equipo, e.potencia_w, e.voltaje, 
        e.corriente_a, e.activo, e.id_habitacion, e.id_fase, e.referencia,
        h.nombre AS nombre_habitacion,
        c.nombre_categoria,
        f.nombre_fase
      FROM equipos e
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      WHERE h.id_vivienda = 1
      ORDER BY h.id_habitacion, e.id_equipo
    `);
    const equipos = equiposRows as any[];

    const equiposActivos = equipos.filter((e) => e.activo === 1);
    const potenciaTotal = equiposActivos.reduce((sum: number, e: any) => sum + e.potencia_w, 0) / 1000;

    let faseA = 0, faseB = 0;
    equiposActivos.forEach((e: any) => {
      const potKw = e.potencia_w / 1000;
      if (e.nombre_fase === 'Fase a') faseA += potKw;
      else if (e.nombre_fase === 'Fase b') faseB += potKw;
      else if (e.nombre_fase === 'Fase a+b') { faseA += potKw / 2; faseB += potKw / 2; }
    });
    const balance = calcularBalanceFases(faseA, faseB);

    const habitacionesMap = new Map<number, any>();
    equipos.forEach((e: any) => {
      if (!habitacionesMap.has(e.id_habitacion)) {
        habitacionesMap.set(e.id_habitacion, {
          id: String(e.id_habitacion),
          nombre: e.nombre_habitacion,
          dispositivos: [],
          potencia_total: 0,
        });
      }
      const hab = habitacionesMap.get(e.id_habitacion)!;
      hab.dispositivos.push({
        id: String(e.id_equipo),
        nombre: e.nombre_equipo,
        icono: getIcono(e.nombre_categoria),
        potencia_w: e.potencia_w,
        activo: e.activo === 1,
        fase: e.nombre_fase,
        referencia: e.referencia,
      });
      if (e.activo === 1) hab.potencia_total += e.potencia_w / 1000;
    });

    const habitaciones = Array.from(habitacionesMap.values()).map((h) => ({
      ...h,
      potencia_kw: parseFloat(h.potencia_total.toFixed(3)),
      estado: clasificarEstadoHabitacion(h.potencia_total),
    }));

    const [registrosRows] = await pool.query(`
      SELECT rc.*, e.potencia_w, e.id_fase, e.nombre_equipo, e.id_habitacion,
             c.nombre_categoria, f.nombre_fase, h.nombre AS nombre_habitacion
      FROM registros_consumo rc
      JOIN equipos e ON rc.id_equipo = e.id_equipo
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE DATE(rc.fecha) = CURDATE()
      ORDER BY rc.hora_inicio
    `);
    const registros = registrosRows as RegistroConsumoCompleto[];

    const consumoHorario = consumoPorHora(registros);
    const horaPico = detectarHoraPico(consumoHorario);
    const consumoDiarioKwh = calcularConsumoTotal(registros);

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
    const consumoDiarioBs = parseFloat((consumoDiarioKwh * tarifa).toFixed(2));

    const distribucion = calcularDistribucionCategorias(registros);
    const estado = clasificarEstadoSistema(potenciaTotal);
    const recomendaciones = generarRecomendaciones({ distribucion, balance, estado, hora_pico: horaPico });

    res.json({
      potencia_activa_kw: parseFloat(potenciaTotal.toFixed(3)),
      cargas_activas: equiposActivos.length,
      cargas_totales: equipos.length,
      consumo_diario_kwh: consumoDiarioKwh,
      consumo_diario_bs: consumoDiarioBs,
      tarifa_bs_kwh: tarifa,
      hora_pico: horaPico,
      fase_dominante: balance.fase_dominante,
      desbalance_porcentaje: balance.desbalance,
      estado_sistema: estado,
      consumo_horario: consumoHorario,
      habitaciones,
      balance_fases: { fase_a_kw: balance.fase_a_kw, fase_b_kw: balance.fase_b_kw, desbalance: balance.desbalance },
      distribucion_categorias: distribucion,
      recomendaciones,
    });
  } catch (error) {
    console.error('Error en dashboard:', error);
    res.status(500).json({ mensaje: 'Error al obtener datos del dashboard' });
  }
};

// ─── GET /api/estado-habitaciones ───────────────────────────────
export const getEstadoHabitaciones = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        h.id_habitacion, h.nombre,
        COALESCE(SUM(CASE WHEN e.activo = 1 THEN e.potencia_w ELSE 0 END), 0) / 1000 AS potencia_kw
      FROM habitaciones h
      LEFT JOIN equipos e ON h.id_habitacion = e.id_habitacion
      WHERE h.id_vivienda = 1
      GROUP BY h.id_habitacion, h.nombre
      ORDER BY h.id_habitacion
    `);
    const habitaciones = (rows as any[]).map((h) => ({
      habitacion_id: String(h.id_habitacion),
      nombre: h.nombre,
      estado: clasificarEstadoHabitacion(parseFloat(h.potencia_kw)),
      potencia_kw: parseFloat(parseFloat(h.potencia_kw).toFixed(3)),
    }));
    res.json(habitaciones);
  } catch (error) {
    console.error('Error en estado-habitaciones:', error);
    res.status(500).json({ mensaje: 'Error al obtener estado de habitaciones' });
  }
};

// ─── GET /api/analisis ──────────────────────────────────────────
export const getAnalisis = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [equiposRows] = await pool.query(`
      SELECT e.*, c.nombre_categoria, f.nombre_fase, h.nombre AS nombre_habitacion
      FROM equipos e
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = 1
    `);
    const equipos = equiposRows as any[];
    const equiposActivos = equipos.filter((e) => e.activo === 1);
    const potenciaTotal = equiposActivos.reduce((s: number, e: any) => s + e.potencia_w, 0) / 1000;

    let faseA = 0, faseB = 0;
    equiposActivos.forEach((e: any) => {
      const pk = e.potencia_w / 1000;
      if (e.nombre_fase === 'Fase a') faseA += pk;
      else if (e.nombre_fase === 'Fase b') faseB += pk;
      else { faseA += pk / 2; faseB += pk / 2; }
    });
    const balance = calcularBalanceFases(faseA, faseB);

    const catMap: Record<string, number> = {};
    let totalPot = 0;
    equiposActivos.forEach((e: any) => {
      const cat = e.nombre_categoria.trim();
      catMap[cat] = (catMap[cat] || 0) + e.potencia_w;
      totalPot += e.potencia_w;
    });

    const colores: Record<string, string> = {
      'climatizacion': '#3b82f6',
      'Entretenimiento': '#8b5cf6',
      'Carga/electronicos': '#06b6d4',
      'Iluminacion': '#f59e0b',
      'Electrodomesticos': '#ef4444',
      'Otros': '#6b7280',
    };

    const distribucion = Object.entries(catMap).map(([cat, w]) => ({
      categoria: cat,
      porcentaje: totalPot > 0 ? parseFloat(((w / totalPot) * 100).toFixed(1)) : 0,
      color: colores[cat] || '#6b7280',
    }));

    const catDominante = distribucion.reduce((max, c) => c.porcentaje > max.porcentaje ? c : max, { categoria: '', porcentaje: 0, color: '' });

    const habMap: Record<string, number> = {};
    equiposActivos.forEach((e: any) => {
      habMap[e.nombre_habitacion] = (habMap[e.nombre_habitacion] || 0) + e.potencia_w;
    });
    const habCritica = Object.entries(habMap).reduce(
      (max, [nombre, w]) => (w > max[1] ? [nombre, w] : max),
      ['', 0] as [string, number]
    );

    const mayorConsumidor = equiposActivos.reduce(
      (max: any, e: any) => (e.potencia_w > (max?.potencia_w || 0) ? e : max),
      null as any
    );

    const estado = clasificarEstadoSistema(potenciaTotal);

    const [regRows] = await pool.query(`
      SELECT rc.consumo_kwh FROM registros_consumo rc
      WHERE DATE(rc.fecha) = CURDATE()
    `);
    const regs = regRows as any[];
    const maxDiaKw = regs.length > 0 ? Math.max(...regs.map((r: any) => parseFloat(r.consumo_kwh))) : 0;
    const promedioKw = regs.length > 0 ? regs.reduce((s: number, r: any) => s + parseFloat(r.consumo_kwh), 0) / regs.length : 0;

    const recomendaciones = generarRecomendaciones({ distribucion, balance, estado, hora_pico: '18:00' });

    res.json({
      categoria_dominante: catDominante.categoria,
      habitacion_critica: habCritica[0],
      recomendaciones,
      estado_sistema: {
        estado,
        potencia_total_kw: parseFloat(potenciaTotal.toFixed(3)),
        mensaje: estado === 'NORMAL' ? 'Sistema operando normalmente'
          : estado === 'MEDIO' ? 'Consumo moderado detectado'
          : 'Consumo crítico - Considere reducir cargas',
      },
      balance_fases: { fase_a_kw: balance.fase_a_kw, fase_b_kw: balance.fase_b_kw, desbalance: balance.desbalance },
      distribucion_categorias: distribucion,
      estadisticas: {
        max_dia_kw: parseFloat(maxDiaKw.toFixed(3)),
        promedio_kw: parseFloat(promedioKw.toFixed(3)),
        mayor_consumidor: mayorConsumidor?.nombre_equipo || 'N/A',
        mayor_consumidor_kw: mayorConsumidor ? mayorConsumidor.potencia_w / 1000 : 0,
      },
    });
  } catch (error) {
    console.error('Error en análisis:', error);
    res.status(500).json({ mensaje: 'Error al obtener análisis' });
  }
};

// ─── POST /api/toggle/:habitacionId/:dispositivoId ──────────────
export const toggleDispositivo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { dispositivoId } = req.params;

    // Obtener estado actual y datos del equipo
    const [rows] = await pool.query(
      'SELECT activo, potencia_w, hora_encendido FROM equipos WHERE id_equipo = ?',
      [dispositivoId]
    );
    const equipos = rows as any[];

    if (equipos.length === 0) {
      res.status(404).json({ mensaje: 'Dispositivo no encontrado' });
      return;
    }

    const equipo = equipos[0];
    const nuevoEstado = equipo.activo === 1 ? 0 : 1;
    const ahora = new Date();

    if (nuevoEstado === 1) {
      // ─── ENCENDER: guardar hora de inicio ───────────────────
      await pool.query(
        'UPDATE equipos SET activo = 1, hora_encendido = ? WHERE id_equipo = ?',
        [ahora, dispositivoId]
      );
    } else {
      // ─── APAGAR: calcular consumo y guardar registro ─────────
      await pool.query(
        'UPDATE equipos SET activo = 0, hora_encendido = NULL WHERE id_equipo = ?',
        [dispositivoId]
      );

      // Si tenía hora de encendido, crear registro de consumo
      if (equipo.hora_encendido) {
        const horaInicio = new Date(equipo.hora_encendido);
        const horaFin = ahora;
        const diferenciaMs = horaFin.getTime() - horaInicio.getTime();
        const horas = diferenciaMs / 3600000; // ms a horas

        // Solo registrar si estuvo encendido al menos 1 minuto
        if (horas >= (1 / 60)) {
          const consumoKwh = parseFloat(((equipo.potencia_w / 1000) * horas).toFixed(3));
          const fecha = horaInicio.toISOString().slice(0, 10);

          // Calcular minutos_activo en formato HH:MM:SS
          const totalSegundos = Math.round(diferenciaMs / 1000);
          const hh = Math.floor(totalSegundos / 3600).toString().padStart(2, '0');
          const mm = Math.floor((totalSegundos % 3600) / 60).toString().padStart(2, '0');
          const ss = (totalSegundos % 60).toString().padStart(2, '0');
          const minutosActivo = `${hh}:${mm}:${ss}`;

          await pool.query(
            `INSERT INTO registros_consumo 
              (id_equipo, fecha, hora_inicio, hora_fin, minutos_activo, consumo_kwh)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
              dispositivoId,
              fecha,
              horaInicio.toTimeString().slice(0, 8),
              horaFin.toTimeString().slice(0, 8),
              minutosActivo,
              consumoKwh,
            ]
          );

          console.log(`Registro creado: equipo ${dispositivoId} — ${horas.toFixed(2)}h — ${consumoKwh} kWh`);
        }
      }
    }

    // Verificar desbalance después del cambio
    const desbalanceInfo = await verificarDesbalance();

    res.json({
      mensaje: nuevoEstado === 1 ? 'Dispositivo encendido' : 'Dispositivo apagado',
      activo: nuevoEstado === 1,
      desbalance: desbalanceInfo,
    });
  } catch (error) {
    console.error('Error en toggle:', error);
    res.status(500).json({ mensaje: 'Error al cambiar estado del dispositivo' });
  }
};

// ─── POST /api/corte-general ────────────────────────────────────
export const corteGeneral = async (_req: Request, res: Response): Promise<void> => {
  try {
    // Antes de apagar todo, registrar el consumo de los equipos que están encendidos
    const [equiposEncendidos] = await pool.query(`
      SELECT id_equipo, potencia_w, hora_encendido
      FROM equipos e
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = 1 AND e.activo = 1 AND e.hora_encendido IS NOT NULL
    `);

    const ahora = new Date();
    for (const equipo of equiposEncendidos as any[]) {
      const horaInicio = new Date(equipo.hora_encendido);
      const diferenciaMs = ahora.getTime() - horaInicio.getTime();
      const horas = diferenciaMs / 3600000;

      if (horas >= (1 / 60)) {
        const consumoKwh = parseFloat(((equipo.potencia_w / 1000) * horas).toFixed(3));
        const fecha = horaInicio.toISOString().slice(0, 10);
        const totalSegundos = Math.round(diferenciaMs / 1000);
        const hh = Math.floor(totalSegundos / 3600).toString().padStart(2, '0');
        const mm = Math.floor((totalSegundos % 3600) / 60).toString().padStart(2, '0');
        const ss = (totalSegundos % 60).toString().padStart(2, '0');

        await pool.query(
          `INSERT INTO registros_consumo (id_equipo, fecha, hora_inicio, hora_fin, minutos_activo, consumo_kwh)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [equipo.id_equipo, fecha, horaInicio.toTimeString().slice(0, 8), ahora.toTimeString().slice(0, 8), `${hh}:${mm}:${ss}`, consumoKwh]
        );
      }
    }

    // Apagar todos y limpiar hora_encendido
    await pool.query(`
      UPDATE equipos e
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      SET e.activo = 0, e.hora_encendido = NULL
      WHERE h.id_vivienda = 1
    `);

    res.json({ mensaje: 'Corte general ejecutado. Todos los dispositivos apagados.' });
  } catch (error) {
    console.error('Error en corte general:', error);
    res.status(500).json({ mensaje: 'Error al ejecutar corte general' });
  }
};

// ─── POST /api/corte-desbalance ─────────────────────────────────
export const corteDesbalance = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [equiposRows] = await pool.query(`
      SELECT e.id_equipo, e.activo, e.potencia_w, e.hora_encendido
      FROM equipos e
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      WHERE h.id_vivienda = 1 AND e.activo = 1
    `);
    const equiposActivos = equiposRows as any[];

    const ahora = new Date();

    // Registrar consumo de equipos encendidos antes del corte
    for (const equipo of equiposActivos) {
      if (equipo.hora_encendido) {
        const horaInicio = new Date(equipo.hora_encendido);
        const diferenciaMs = ahora.getTime() - horaInicio.getTime();
        const horas = diferenciaMs / 3600000;

        if (horas >= (1 / 60)) {
          const consumoKwh = parseFloat(((equipo.potencia_w / 1000) * horas).toFixed(3));
          const fecha = horaInicio.toISOString().slice(0, 10);
          const totalSegundos = Math.round(diferenciaMs / 1000);
          const hh = Math.floor(totalSegundos / 3600).toString().padStart(2, '0');
          const mm = Math.floor((totalSegundos % 3600) / 60).toString().padStart(2, '0');
          const ss = (totalSegundos % 60).toString().padStart(2, '0');

          await pool.query(
            `INSERT INTO registros_consumo (id_equipo, fecha, hora_inicio, hora_fin, minutos_activo, consumo_kwh)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [equipo.id_equipo, fecha, horaInicio.toTimeString().slice(0, 8), ahora.toTimeString().slice(0, 8), `${hh}:${mm}:${ss}`, consumoKwh]
          );
        }
      }
    }

    // Apagar todos
    await pool.query(`
      UPDATE equipos e
      JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
      SET e.activo = 0, e.hora_encendido = NULL
      WHERE h.id_vivienda = 1
    `);

    // Re-encender después de 5 segundos
    setTimeout(async () => {
      try {
        const ids = equiposActivos.map((e: any) => e.id_equipo);
        if (ids.length > 0) {
          const ahoraReencendido = new Date();
          for (const id of ids) {
            await pool.query(
              'UPDATE equipos SET activo = 1, hora_encendido = ? WHERE id_equipo = ?',
              [ahoraReencendido, id]
            );
          }
        }
        console.log('Desbalance: equipos re-encendidos después de 5 segundos');
      } catch (err) {
        console.error('Error al re-encender equipos:', err);
      }
    }, 5000);

    res.json({
      mensaje: 'Desbalance de fases detectado. Corte de 5 segundos ejecutado. Los equipos se re-encenderán automáticamente.',
      equipos_afectados: equiposActivos.length,
    });
  } catch (error) {
    console.error('Error en corte por desbalance:', error);
    res.status(500).json({ mensaje: 'Error al ejecutar corte por desbalance' });
  }
};

// ─── FUNCIÓN AUXILIAR: Verificar desbalance ──────────────────────
async function verificarDesbalance(): Promise<{ desbalance: number; critico: boolean }> {
  const [rows] = await pool.query(`
    SELECT e.potencia_w, f.nombre_fase
    FROM equipos e
    JOIN fases f ON e.id_fase = f.id_fase
    JOIN habitaciones h ON e.id_habitacion = h.id_habitacion
    WHERE h.id_vivienda = 1 AND e.activo = 1
  `);
  let faseA = 0, faseB = 0;
  (rows as any[]).forEach((e: any) => {
    const kw = e.potencia_w / 1000;
    if (e.nombre_fase === 'Fase a') faseA += kw;
    else if (e.nombre_fase === 'Fase b') faseB += kw;
    else { faseA += kw / 2; faseB += kw / 2; }
  });
  const balance = calcularBalanceFases(faseA, faseB);
  return { desbalance: balance.desbalance, critico: balance.desbalance >= UMBRAL_DESBALANCE };
}