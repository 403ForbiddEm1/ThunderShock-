// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Utilidades de Fechas Index-Friendly          ║
// ║  Rangos UTC/Local para aprovechar índices B-Tree en Postgres ║
// ╚══════════════════════════════════════════════════════════════╝

/**
 * Convierte "YYYY-MM-DD" (o hoy) en rango [start, end) indexable en PostgreSQL,
 * evitando funciones no indexables como WHERE DATE(fecha) = ...
 */
export function getDayBounds(fechaStr?: string): {
  fechaStr: string;
  start: Date;
  end: Date;
} {
  const target = fechaStr || new Date().toISOString().slice(0, 10);
  const start = new Date(`${target}T00:00:00.000Z`);
  const end = new Date(`${target}T23:59:59.999Z`);
  return { fechaStr: target, start, end };
}

/**
 * Rango mensual [inicioMes, inicioSiguienteMes) para consultas indexadas en PostgreSQL.
 */
export function getMonthBounds(anio: number, mes: number): {
  start: Date;
  end: Date;
} {
  const start = new Date(Date.UTC(anio, mes - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(anio, mes, 1, 0, 0, 0, 0));
  return { start, end };
}

/**
 * Convierte "YYYY-MM-DD" a objeto Date compatible con columnas @db.Date de Prisma.
 */
export function parseDateOnly(fechaStr: string): Date {
  const clean = fechaStr.slice(0, 10);
  return new Date(`${clean}T00:00:00.000Z`);
}

/**
 * Parsea tanto horas sueltas ("05:30", "05:30:00") como datetimes completos
 * ("2026-03-16 05:30:00" o ISO) usando la fecha base cuando solo viene la hora.
 */
export function parseFechaHora(fechaBaseStr: string, value: string | Date): Date {
  if (value instanceof Date) return value;
  const trimmed = value.trim();
  const baseDate = fechaBaseStr.slice(0, 10);

  // Formato "HH:MM" o "HH:MM:SS"
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const timePart = trimmed.length === 5 ? `${trimmed}:00` : trimmed;
    return new Date(`${baseDate}T${timePart}.000Z`);
  }

  // Formato MySQL "YYYY-MM-DD HH:MM:SS"
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const normalized = trimmed.replace(/\s+/, 'T');
    return new Date(normalized.length === 16 ? `${normalized}:00.000Z` : `${normalized}.000Z`);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Formato de fecha/hora inválido: ${value}`);
  }
  return parsed;
}

/**
 * Formatea una diferencia en milisegundos como "HH:MM:SS".
 */
export function formatDuracionHhMmSs(diferenciaMs: number): string {
  const totalSegundos = Math.max(0, Math.round(diferenciaMs / 1000));
  const hh = Math.floor(totalSegundos / 3600).toString().padStart(2, '0');
  const mm = Math.floor((totalSegundos % 3600) / 60).toString().padStart(2, '0');
  const ss = (totalSegundos % 60).toString().padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}
