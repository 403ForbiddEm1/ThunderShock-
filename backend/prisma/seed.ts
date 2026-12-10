// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Seed & Migrador de Datos MySQL -> PostgreSQL ║
// ║  Importa database/casa.sql, hashea contraseñas y sincroniza  ║
// ║  secuencias SERIAL de PostgreSQL (Local o Neon).             ║
// ╚══════════════════════════════════════════════════════════════╝

import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient, RolUsuario } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Parsea bloques VALUES (...) de un volcado SQL de MySQL/MariaDB,
 * respetando comillas simples y escapes (\' y \").
 */
function parseSqlValues(sql: string, tableName: string): (string | number | null)[][] {
  const regex = new RegExp(
    `INSERT INTO \`${tableName}\`\\s*\\([^)]+\\)\\s*VALUES\\s*([\\s\\S]*?);`,
    'gi'
  );
  const rows: (string | number | null)[][] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sql)) !== null) {
    const block = match[1];
    let i = 0;

    while (i < block.length) {
      if (block[i] === '(') {
        i++;
        const tuple: (string | number | null)[] = [];

        while (i < block.length && block[i] !== ')') {
          while (i < block.length && /\s/.test(block[i])) i++;

          if (block[i] === "'") {
            i++;
            let str = '';
            while (i < block.length) {
              if (block[i] === '\\' && i + 1 < block.length) {
                str += block[i + 1];
                i += 2;
              } else if (block[i] === "'" && block[i + 1] === "'") {
                str += "'";
                i += 2;
              } else if (block[i] === "'") {
                i++;
                break;
              } else {
                str += block[i];
                i++;
              }
            }
            tuple.push(str);
          } else {
            let raw = '';
            while (i < block.length && block[i] !== ',' && block[i] !== ')') {
              raw += block[i];
              i++;
            }
            const trimmed = raw.trim();
            if (trimmed.toUpperCase() === 'NULL') {
              tuple.push(null);
            } else if (trimmed !== '') {
              const num = Number(trimmed);
              tuple.push(Number.isNaN(num) ? trimmed : num);
            }
          }

          while (i < block.length && /\s/.test(block[i])) i++;
          if (block[i] === ',') i++;
        }

        if (block[i] === ')') i++;
        if (tuple.length > 0) rows.push(tuple);
      } else {
        i++;
      }
    }
  }

  return rows;
}

function parseMySqlDateTime(val: string | number | null): Date {
  if (!val) return new Date();
  const str = String(val).trim();
  // Convertir "YYYY-MM-DD HH:MM:SS" o "YYYY-MM-DD" a ISO UTC/local estable
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return new Date(`${str}T00:00:00.000Z`);
  }
  return new Date(str.replace(' ', 'T') + 'Z');
}

async function resetPostgresSequences(): Promise<void> {
  const tables: [string, string][] = [
    ['usuarios', 'id_usuario'],
    ['viviendas', 'id_vivienda'],
    ['habitaciones', 'id_habitacion'],
    ['categorias', 'id_categoria'],
    ['fases', 'id_fase'],
    ['equipos', 'id_equipo'],
    ['registros_consumo', 'id_registro'],
    ['consumo_diario', 'id_consumo_diario'],
    ['audit_logs', 'id_audit'],
    ['telemetria_lecturas', 'id_lectura'],
  ];

  for (const [table, pk] of tables) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"${table}"', '${pk}'), COALESCE((SELECT MAX("${pk}") FROM "${table}"), 1), (SELECT COUNT(*) > 0 FROM "${table}"));`
    );
  }
}

async function main(): Promise<void> {
  const sqlPath = path.resolve(__dirname, '../../database/casa.sql');
  if (!fs.existsSync(sqlPath)) {
    throw new Error(`No se encontró el archivo SQL origen en: ${sqlPath}`);
  }

  console.log('Leyendo volcado origen database/casa.sql...');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  // 1. Categorías
  const categoriasRaw = parseSqlValues(sql, 'categorias');
  for (const [id_categoria, nombre_categoria] of categoriasRaw) {
    await prisma.categoria.upsert({
      where: { id_categoria: Number(id_categoria) },
      update: { nombre_categoria: String(nombre_categoria).trim() },
      create: {
        id_categoria: Number(id_categoria),
        nombre_categoria: String(nombre_categoria).trim(),
      },
    });
  }
  console.log(`Categorías migradas: ${categoriasRaw.length}`);

  // 2. Fases
  const fasesRaw = parseSqlValues(sql, 'fases');
  for (const [id_fase, nombre_fase, descripcion] of fasesRaw) {
    await prisma.fase.upsert({
      where: { id_fase: Number(id_fase) },
      update: {
        nombre_fase: String(nombre_fase),
        descripcion: descripcion ? String(descripcion) : null,
      },
      create: {
        id_fase: Number(id_fase),
        nombre_fase: String(nombre_fase),
        descripcion: descripcion ? String(descripcion) : null,
      },
    });
  }
  console.log(`Fases migradas: ${fasesRaw.length}`);

  // 3. Usuarios (hasheando contraseñas legacy en texto plano con bcrypt cost 12)
  const usuariosRaw = parseSqlValues(sql, 'usuarios');
  for (const [id_usuario, nombre, correo, contrasena, rol, fecha_creacion, activo] of usuariosRaw) {
    const rawPass = process.env.SEED_ADMIN_PASSWORD || String(contrasena || 'ChangeMe_2026!');
    const hashedPassword = rawPass.startsWith('$2')
      ? rawPass
      : await bcrypt.hash(rawPass, 12);

    const rolEnum: RolUsuario = String(rol) === 'admin' ? 'admin' : 'usuario';

    await prisma.usuario.upsert({
      where: { id_usuario: Number(id_usuario) },
      update: {
        nombre: String(nombre),
        correo: String(correo).toLowerCase().trim(),
        contrasena: hashedPassword,
        rol: rolEnum,
        activo: Number(activo) === 1,
      },
      create: {
        id_usuario: Number(id_usuario),
        nombre: String(nombre),
        correo: String(correo).toLowerCase().trim(),
        contrasena: hashedPassword,
        rol: rolEnum,
        fecha_creacion: parseMySqlDateTime(fecha_creacion),
        activo: Number(activo) === 1,
      },
    });
  }
  console.log(`Usuarios migrados (con hash bcrypt): ${usuariosRaw.length}`);

  // 4. Viviendas
  const viviendasRaw = parseSqlValues(sql, 'viviendas');
  for (const [id_vivienda, nombre_vivienda, direccion, ciudad, id_usuario, fecha_creacion] of viviendasRaw) {
    await prisma.vivienda.upsert({
      where: { id_vivienda: Number(id_vivienda) },
      update: {
        nombre_vivienda: String(nombre_vivienda),
        direccion: direccion ? String(direccion) : null,
        ciudad: String(ciudad),
        id_usuario: Number(id_usuario),
      },
      create: {
        id_vivienda: Number(id_vivienda),
        nombre_vivienda: String(nombre_vivienda),
        direccion: direccion ? String(direccion) : null,
        ciudad: String(ciudad),
        id_usuario: Number(id_usuario),
        fecha_creacion: parseMySqlDateTime(fecha_creacion),
      },
    });
  }
  console.log(`Viviendas migradas: ${viviendasRaw.length}`);

  // 5. Habitaciones
  const habitacionesRaw = parseSqlValues(sql, 'habitaciones');
  for (const [id_habitacion, nombre, id_vivienda] of habitacionesRaw) {
    await prisma.habitacion.upsert({
      where: { id_habitacion: Number(id_habitacion) },
      update: {
        nombre: String(nombre),
        id_vivienda: Number(id_vivienda),
      },
      create: {
        id_habitacion: Number(id_habitacion),
        nombre: String(nombre),
        id_vivienda: Number(id_vivienda),
      },
    });
  }
  console.log(`Habitaciones migradas: ${habitacionesRaw.length}`);

  // 6. Equipos
  const equiposRaw = parseSqlValues(sql, 'equipos');
  for (const [
    id_equipo,
    nombre_equipo,
    potencia_w,
    voltaje,
    corriente_a,
    referencia,
    id_categoria,
    id_habitacion,
    id_fase,
    activo,
  ] of equiposRaw) {
    await prisma.equipo.upsert({
      where: { id_equipo: Number(id_equipo) },
      update: {
        nombre_equipo: String(nombre_equipo),
        potencia_w: Number(potencia_w),
        voltaje: Number(voltaje),
        corriente_a: Number(corriente_a),
        referencia: referencia ? String(referencia) : null,
        id_categoria: Number(id_categoria),
        id_habitacion: Number(id_habitacion),
        id_fase: Number(id_fase),
        activo: Number(activo) === 1,
      },
      create: {
        id_equipo: Number(id_equipo),
        nombre_equipo: String(nombre_equipo),
        potencia_w: Number(potencia_w),
        voltaje: Number(voltaje),
        corriente_a: Number(corriente_a),
        referencia: referencia ? String(referencia) : null,
        id_categoria: Number(id_categoria),
        id_habitacion: Number(id_habitacion),
        id_fase: Number(id_fase),
        activo: Number(activo) === 1,
      },
    });
  }
  console.log(`Equipos migrados: ${equiposRaw.length}`);

  // 7. Consumo Diario (deduplicando filas por id_vivienda + fecha)
  const consumoDiarioRaw = parseSqlValues(sql, 'consumo_diario');
  const consumoMap = new Map<string, (string | number | null)[]>();
  for (const row of consumoDiarioRaw) {
    const key = `${row[1]}_${row[2]}`;
    consumoMap.set(key, row); // Conserva la versión más reciente del dump
  }

  for (const row of Array.from(consumoMap.values())) {
    const [
      ,
      id_vivienda,
      fecha,
      total_kwh,
      tarifa_bs,
      tasa_dolar,
      costo_bs,
      costo_usd,
      fase_a_kwh,
      fase_b_kwh,
      categoria_mayor_consumo,
      equipo_mayor_consumo,
      creado_en,
    ] = row;

    const fechaDate = parseMySqlDateTime(fecha);
    await prisma.consumoDiario.upsert({
      where: {
        id_vivienda_fecha: {
          id_vivienda: Number(id_vivienda),
          fecha: fechaDate,
        },
      },
      update: {
        total_kwh: total_kwh !== null ? Number(total_kwh) : null,
        tarifa_bs: tarifa_bs !== null ? Number(tarifa_bs) : null,
        tasa_dolar: tasa_dolar !== null ? Number(tasa_dolar) : null,
        costo_bs: costo_bs !== null ? Number(costo_bs) : null,
        costo_usd: costo_usd !== null ? Number(costo_usd) : null,
        fase_a_kwh: fase_a_kwh !== null ? Number(fase_a_kwh) : null,
        fase_b_kwh: fase_b_kwh !== null ? Number(fase_b_kwh) : null,
        categoria_mayor_consumo: String(categoria_mayor_consumo || '').trim(),
        equipo_mayor_consumo: String(equipo_mayor_consumo || '').trim(),
      },
      create: {
        id_vivienda: Number(id_vivienda),
        fecha: fechaDate,
        total_kwh: total_kwh !== null ? Number(total_kwh) : null,
        tarifa_bs: tarifa_bs !== null ? Number(tarifa_bs) : null,
        tasa_dolar: tasa_dolar !== null ? Number(tasa_dolar) : null,
        costo_bs: costo_bs !== null ? Number(costo_bs) : null,
        costo_usd: costo_usd !== null ? Number(costo_usd) : null,
        fase_a_kwh: fase_a_kwh !== null ? Number(fase_a_kwh) : null,
        fase_b_kwh: fase_b_kwh !== null ? Number(fase_b_kwh) : null,
        categoria_mayor_consumo: String(categoria_mayor_consumo || '').trim(),
        equipo_mayor_consumo: String(equipo_mayor_consumo || '').trim(),
        creado_en: parseMySqlDateTime(creado_en),
      },
    });
  }
  console.log(`Consumos diarios migrados (deduplicados): ${consumoMap.size}`);

  // 8. Registros de Consumo (en lotes de 500 con skipDuplicates)
  const registrosRaw = parseSqlValues(sql, 'registros_consumo');
  const CHUNK_SIZE = 500;
  let insertados = 0;

  for (let i = 0; i < registrosRaw.length; i += CHUNK_SIZE) {
    const chunk = registrosRaw.slice(i, i + CHUNK_SIZE).map((r) => ({
      id_registro: Number(r[0]),
      id_equipo: Number(r[1]),
      fecha: parseMySqlDateTime(r[2]),
      hora_inicio: parseMySqlDateTime(r[3]),
      hora_fin: parseMySqlDateTime(r[4]),
      minutos_activo: String(r[5]),
      consumo_kwh: Number(r[6]),
      creado_en: parseMySqlDateTime(r[7]),
    }));

    const res = await prisma.registroConsumo.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    insertados += res.count;
  }
  console.log(`Registros de consumo migrados: ${insertados} nuevos (total en dump: ${registrosRaw.length})`);

  // 9. Sincronizar secuencias SERIAL en PostgreSQL
  await resetPostgresSequences();
  console.log('Secuencias SERIAL de PostgreSQL sincronizadas correctamente.');
}

main()
  .catch((err) => {
    console.error('Error durante la ejecución del seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
