// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Motor de Cálculo Diario (Cron)              ║
// ║  Calcula y guarda resumen en consumo_diario                 ║
// ╚══════════════════════════════════════════════════════════════╝

import cron from 'node-cron';
import pool from '../config/db';
import { calcularConsumoTotal } from './calculosElectricos';

// ─── FUNCIÓN PRINCIPAL DEL MOTOR ────────────────────────────────
export async function ejecutarMotorDiario(fecha?: string): Promise<void> {
  const fechaCalculo = fecha || new Date().toISOString().slice(0, 10);
  console.log(`Motor de cálculo: procesando ${fechaCalculo}...`);

  try {
    const [registrosRows] = await pool.query(`
      SELECT 
        rc.consumo_kwh, rc.id_equipo,
        e.nombre_equipo, e.potencia_w, e.id_fase, e.id_categoria,
        c.nombre_categoria, f.nombre_fase
      FROM registros_consumo rc
      JOIN equipos e ON rc.id_equipo = e.id_equipo
      JOIN categorias c ON e.id_categoria = c.id_categoria
      JOIN fases f ON e.id_fase = f.id_fase
      WHERE DATE(rc.fecha) = ?
    `, [fechaCalculo]);

    const registros = registrosRows as any[];

    if (registros.length === 0) {
      console.log(`Motor: sin registros para ${fechaCalculo}`);
      return;
    }

    // 2. Total kWh — calcularConsumoTotal ya tiene el parseFloat interno
    const totalKwh = calcularConsumoTotal(registros);

    // 3. Consumo por fase — CORRECCIÓN: parseFloat en consumo_kwh (MySQL lo devuelve como string)
    let faseAKwh = 0, faseBKwh = 0;
    registros.forEach((r: any) => {
      const kwh = parseFloat(r.consumo_kwh);
      if (r.nombre_fase === 'Fase a') {
        faseAKwh += kwh;
      } else if (r.nombre_fase === 'Fase b') {
        faseBKwh += kwh;
      } else if (r.nombre_fase === 'Fase a+b') {
        faseAKwh += kwh / 2;
        faseBKwh += kwh / 2;
      }
    });

    // 4. Categoría mayor consumo — CORRECCIÓN: parseFloat
    const consumoPorCat: Record<string, number> = {};
    registros.forEach((r: any) => {
      const cat = r.nombre_categoria.trim();
      consumoPorCat[cat] = (consumoPorCat[cat] || 0) + parseFloat(r.consumo_kwh);
    });
    const catMayor = Object.entries(consumoPorCat)
      .sort((a, b) => b[1] - a[1])[0];

    // 5. Equipo mayor consumo — CORRECCIÓN: parseFloat
    const consumoPorEquipo: Record<string, { nombre: string; total: number }> = {};
    registros.forEach((r: any) => {
      if (!consumoPorEquipo[r.id_equipo]) {
        consumoPorEquipo[r.id_equipo] = { nombre: r.nombre_equipo, total: 0 };
      }
      consumoPorEquipo[r.id_equipo].total += parseFloat(r.consumo_kwh);
    });
    const equipoMayor = Object.values(consumoPorEquipo)
      .sort((a, b) => b.total - a.total)[0];

    // 6. Obtener tarifa
    let tarifa = 9.50;
    const [tarifaRows] = await pool.query(
      'SELECT tarifa_bs FROM consumo_diario WHERE tarifa_bs > 0 ORDER BY fecha DESC LIMIT 1'
    );
    if ((tarifaRows as any[]).length > 0) {
      tarifa = parseFloat((tarifaRows as any[])[0].tarifa_bs);
    }

    const costoBs = parseFloat((totalKwh * tarifa).toFixed(2));

    // 7. Insertar o actualizar en consumo_diario
    const [existing] = await pool.query(
      'SELECT id_consumo_diario FROM consumo_diario WHERE fecha = ? AND id_vivienda = 1',
      [fechaCalculo]
    );

    if ((existing as any[]).length > 0) {
      await pool.query(
        `UPDATE consumo_diario SET 
          total_kwh = ?,
          tarifa_bs = ?,
          costo_bs = ?,
          fase_a_kwh = ?,
          fase_b_kwh = ?,
          categoria_mayor_consumo = ?,
          equipo_mayor_consumo = ?
        WHERE fecha = ? AND id_vivienda = 1`,
        [
          totalKwh, tarifa, costoBs,
          parseFloat(faseAKwh.toFixed(3)),
          parseFloat(faseBKwh.toFixed(3)),
          catMayor ? catMayor[0] : '',
          equipoMayor ? equipoMayor.nombre : '',
          fechaCalculo,
        ]
      );
    } else {
      await pool.query(
        `INSERT INTO consumo_diario 
          (id_vivienda, fecha, total_kwh, tarifa_bs, costo_bs, fase_a_kwh, fase_b_kwh, categoria_mayor_consumo, equipo_mayor_consumo)
        VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          fechaCalculo, totalKwh, tarifa, costoBs,
          parseFloat(faseAKwh.toFixed(3)),
          parseFloat(faseBKwh.toFixed(3)),
          catMayor ? catMayor[0] : '',
          equipoMayor ? equipoMayor.nombre : '',
        ]
      );
    }

    console.log(`Motor: ${fechaCalculo} calculado -> ${totalKwh} kWh, ${costoBs} Bs`);
  } catch (error) {
    console.error('Motor de cálculo — Error:', error);
  }
}

// ─── PROGRAMADOR DE TAREAS ──────────────────────────────────────
export function iniciarCronMotor(): void {
  console.log('Motor de cálculo programado (cada día a las 23:59)');

  cron.schedule('59 23 * * *', async () => {
    console.log('Ejecutando motor de cálculo diario (programado)...');
    await ejecutarMotorDiario();
  });

  setTimeout(async () => {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    const fechaAyer = ayer.toISOString().slice(0, 10);

    const [existing] = await pool.query(
      'SELECT id_consumo_diario FROM consumo_diario WHERE fecha = ? AND id_vivienda = 1',
      [fechaAyer]
    );

    if ((existing as any[]).length === 0) {
      console.log(`Motor: calculando datos pendientes de ${fechaAyer}...`);
      await ejecutarMotorDiario(fechaAyer);
    }
  }, 5000);
}