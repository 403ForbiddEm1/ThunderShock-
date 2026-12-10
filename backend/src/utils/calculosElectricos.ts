// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Motor de Cálculos Eléctricos               ║
// ║  Todas las fórmulas del sistema de monitoreo energético     ║
// ╚══════════════════════════════════════════════════════════════╝

// ─── INTERFACES ─────────────────────────────────────────────────

export interface RegistroConsumo {
  id_registro: number;
  id_equipo: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  minutos_activo: string;
  consumo_kwh: number;
  potencia_w?: number;
  id_categoria?: number;
  id_fase?: number;
  nombre_equipo?: string;
  nombre_categoria?: string;
  nombre_fase?: string;
  id_habitacion?: number;
}

export interface ConsumoHorario {
  hora: number;
  kw: number;
  estado: 'VERDE' | 'AMARILLO' | 'ROJO';
}

export interface BalanceFases {
  fase_a_kw: number;
  fase_b_kw: number;
  desbalance: number;
  fase_dominante: 'A' | 'B';
}

export interface Recomendacion {
  id: string;
  tipo: 'info' | 'warning' | 'success';
  mensaje: string;
}

export interface DistribucionCategoria {
  categoria: string;
  porcentaje: number;
  color: string;
}

// ─── FÓRMULA 1: POTENCIA ELÉCTRICA ─────────────────────────────
// P = V × I
export function calcularPotencia(voltaje: number, corriente: number): number {
  return voltaje * corriente;
}

// ─── FÓRMULA 2: ENERGÍA CONSUMIDA ──────────────────────────────
// E = P × t (resultado en Wh)
export function calcularEnergia(potenciaW: number, horas: number): number {
  return potenciaW * horas;
}

// ─── FÓRMULA 3: CONVERSIÓN A kWh ───────────────────────────────
// kWh = Wh / 1000
export function convertirAKwh(wh: number): number {
  return wh / 1000;
}

// ─── FÓRMULA 4: COSTO ELÉCTRICO ────────────────────────────────
// Costo = kWh × tarifa
export function calcularCosto(kwh: number, tarifa: number): number {
  return parseFloat((kwh * tarifa).toFixed(2));
}

// ─── FÓRMULA 5: CONSUMO TOTAL ──────────────────────────────────
// E_total = Σ E_i
// CORRECCIÓN: MySQL devuelve consumo_kwh como string, hay que convertir con parseFloat
export function calcularConsumoTotal(registros: { consumo_kwh: number }[]): number {
  return parseFloat(
    registros.reduce((total, r) => total + parseFloat(r.consumo_kwh as any), 0).toFixed(3)
  );
}

// ─── FÓRMULA 6: BALANCE DE FASES ───────────────────────────────
// ΔF = |FA - FB| / (FA + FB) × 100
export function calcularBalanceFases(faseA_kw: number, faseB_kw: number): BalanceFases {
  const a = parseFloat(faseA_kw as any) || 0;
  const b = parseFloat(faseB_kw as any) || 0;
  const total = a + b;
  const desbalance = total > 0 ? (Math.abs(a - b) / total) * 100 : 0;
  return {
    fase_a_kw: parseFloat(a.toFixed(3)),
    fase_b_kw: parseFloat(b.toFixed(3)),
    desbalance: parseFloat(desbalance.toFixed(1)),
    fase_dominante: a >= b ? 'A' : 'B',
  };
}

// ─── FÓRMULA 7: CLASIFICACIÓN DE CONSUMO (Z-score) ─────────────
// Z = (x - μ) / σ
export function clasificarConsumo(
  valor: number,
  promedio: number,
  desviacion: number
): 'VERDE' | 'AMARILLO' | 'ROJO' {
  if (desviacion === 0) return 'VERDE';
  const z = (valor - promedio) / desviacion;
  if (z > 2) return 'ROJO';
  if (z > 1) return 'AMARILLO';
  return 'VERDE';
}

// ─── CLASIFICACIÓN DE ESTADO DE HABITACIÓN ──────────────────────
export function clasificarEstadoHabitacion(
  potencia_kw: number
): 'APAGADO' | 'VERDE' | 'AMARILLO' | 'ROJO' {
  if (potencia_kw <= 0) return 'APAGADO';
  if (potencia_kw < 0.5) return 'VERDE';
  if (potencia_kw < 2.0) return 'AMARILLO';
  return 'ROJO';
}

// ─── CLASIFICACIÓN DE ESTADO DEL SISTEMA ────────────────────────
export function clasificarEstadoSistema(
  potencia_total_kw: number
): 'NORMAL' | 'MEDIO' | 'CRITICO' {
  if (potencia_total_kw < 5) return 'NORMAL';
  if (potencia_total_kw < 15) return 'MEDIO';
  return 'CRITICO';
}

// ─── CONSUMO POR HORA (para gráfica 24h) ────────────────────────
export function consumoPorHora(registros: RegistroConsumo[]): ConsumoHorario[] {
  const horas: number[] = new Array(24).fill(0);

  registros.forEach((r) => {
    const horaInicio = new Date(r.hora_inicio).getHours();
    const horaFin = new Date(r.hora_fin).getHours() || 24;
    const potencia_kw = (r.potencia_w || 0) / 1000;

    for (let h = horaInicio; h < horaFin && h < 24; h++) {
      horas[h] += potencia_kw;
    }
  });

  const valoresActivos = horas.filter((v) => v > 0);
  const promedio =
    valoresActivos.length > 0
      ? valoresActivos.reduce((a, b) => a + b, 0) / valoresActivos.length
      : 0;
  const desviacion =
    valoresActivos.length > 0
      ? Math.sqrt(
          valoresActivos.reduce((sum, v) => sum + Math.pow(v - promedio, 2), 0) /
            valoresActivos.length
        )
      : 0;

  return horas.map((kw, hora) => ({
    hora,
    kw: parseFloat(kw.toFixed(3)),
    estado: clasificarConsumo(kw, promedio, desviacion),
  }));
}

// ─── FÓRMULA 8: PROMEDIO DE CONSUMO ─────────────────────────────
export function promedioConsumo(total: number, dias: number): number {
  if (dias === 0) return 0;
  return parseFloat((total / dias).toFixed(2));
}

// ─── FÓRMULA 9: PROMEDIO PONDERADO ──────────────────────────────
export function promedioPonderado(valores: number[], pesos: number[]): number {
  let sumProducto = 0;
  let sumPesos = 0;
  for (let i = 0; i < valores.length; i++) {
    sumProducto += valores[i] * (pesos[i] || 1);
    sumPesos += pesos[i] || 1;
  }
  return sumPesos > 0 ? parseFloat((sumProducto / sumPesos).toFixed(3)) : 0;
}

// ─── FÓRMULA 10: FACTOR DE CARGA ───────────────────────────────
export function factorCarga(promedio: number, maximo: number): number {
  if (maximo === 0) return 0;
  return parseFloat((promedio / maximo).toFixed(3));
}

// ─── FÓRMULA 11: GRADIENTE DE CONSUMO (derivada discreta) ──────
export function gradienteConsumo(consumos: number[]): number[] {
  return consumos.map((v, i) => (i > 0 ? parseFloat((v - consumos[i - 1]).toFixed(3)) : 0));
}

// ─── DISTRIBUCIÓN POR CATEGORÍA ────────────────────────────────
const COLORES_CATEGORIA: Record<string, string> = {
  climatizacion: '#3b82f6',
  Entretenimiento: '#8b5cf6',
  'Carga/electronicos': '#06b6d4',
  Iluminacion: '#f59e0b',
  'Iluminacion ': '#f59e0b',
  Electrodomesticos: '#ef4444',
  'Electrodomesticos ': '#ef4444',
  Otros: '#6b7280',
};

export function calcularDistribucionCategorias(
  registros: RegistroConsumo[]
): DistribucionCategoria[] {
  const consumoPorCat: Record<string, number> = {};
  let total = 0;

  registros.forEach((r) => {
    const cat = r.nombre_categoria || 'Otros';
    consumoPorCat[cat] = (consumoPorCat[cat] || 0) + parseFloat(r.consumo_kwh as any);
    total += parseFloat(r.consumo_kwh as any);
  });

  if (total === 0) return [];

  return Object.entries(consumoPorCat).map(([categoria, consumo]) => ({
    categoria: categoria.trim(),
    porcentaje: parseFloat(((consumo / total) * 100).toFixed(1)),
    color: COLORES_CATEGORIA[categoria] || '#6b7280',
  }));
}

// ─── HORA PICO DEL DÍA ─────────────────────────────────────────
export function detectarHoraPico(consumoHorario: ConsumoHorario[]): string {
  let maxKw = 0;
  let horaPico = 0;
  consumoHorario.forEach((ch) => {
    if (ch.kw > maxKw) {
      maxKw = ch.kw;
      horaPico = ch.hora;
    }
  });
  return `${horaPico.toString().padStart(2, '0')}:00`;
}

// ─── RECOMENDACIONES AUTOMÁTICAS ────────────────────────────────
export function generarRecomendaciones(datos: {
  distribucion: DistribucionCategoria[];
  balance: BalanceFases;
  estado: 'NORMAL' | 'MEDIO' | 'CRITICO';
  hora_pico: string;
}): Recomendacion[] {
  const recs: Recomendacion[] = [];
  let id = 1;

  const catMax = datos.distribucion.reduce(
    (max, c) => (c.porcentaje > max.porcentaje ? c : max),
    { categoria: '', porcentaje: 0, color: '' }
  );

  if (catMax.porcentaje > 40) {
    recs.push({
      id: `rec-${id++}`,
      tipo: 'warning',
      mensaje: `${catMax.categoria} representa el ${catMax.porcentaje}% del consumo. Se recomienda optimizar su uso.`,
    });
  }

  if (datos.balance.desbalance > 20) {
    recs.push({
      id: `rec-${id++}`,
      tipo: 'warning',
      mensaje: `Desbalance de fases del ${datos.balance.desbalance}%. Considere redistribuir cargas entre Fase A y Fase B.`,
    });
  } else if (datos.balance.desbalance < 10) {
    recs.push({
      id: `rec-${id++}`,
      tipo: 'success',
      mensaje: `Balance de fases óptimo (${datos.balance.desbalance}%). El sistema está bien distribuido.`,
    });
  }

  if (datos.estado === 'CRITICO') {
    recs.push({
      id: `rec-${id++}`,
      tipo: 'warning',
      mensaje: 'El sistema está en estado CRÍTICO. Considere apagar equipos no esenciales.',
    });
  } else if (datos.estado === 'NORMAL') {
    recs.push({
      id: `rec-${id++}`,
      tipo: 'success',
      mensaje: 'El sistema opera dentro de los parámetros normales de consumo.',
    });
  }

  const horaPicoNum = parseInt(datos.hora_pico);
  if (horaPicoNum >= 18 && horaPicoNum <= 21) {
    recs.push({
      id: `rec-${id++}`,
      tipo: 'info',
      mensaje: `El pico de consumo ocurre a las ${datos.hora_pico}. Considere mover cargas a horas de menor demanda.`,
    });
  }

  return recs;
}

// ─── CONVERTIR MINUTOS_ACTIVO (TIME) A HORAS ───────────────────
export function timeToHoras(timeStr: string): number {
  const parts = timeStr.split(':');
  const h = parseInt(parts[0]) || 0;
  const m = parseInt(parts[1]) || 0;
  const s = parseInt(parts[2]) || 0;
  return h + m / 60 + s / 3600;
}