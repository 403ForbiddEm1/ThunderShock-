/**
 * Motor de Cálculo Eléctrico - ThunderShock
 * 
 * Este módulo contiene todas las fórmulas matemáticas utilizadas
 * para el análisis energético del sistema.
 */

import type { ConsumoHora, RegistroConsumo } from '@/types';

/**
 * Fórmula 1: Potencia Eléctrica
 * P = V × I
 */
export function calcularPotencia(voltaje: number, corriente: number): number {
  return voltaje * corriente;
}

/**
 * Fórmula 2: Energía Consumida
 * E = P × t
 * Donde t está en horas
 */
export function calcularEnergia(potenciaW: number, horas: number): number {
  return (potenciaW * horas) / 1000; // Retorna en kWh
}

/**
 * Fórmula 3: Costo Eléctrico
 * Costo = kWh × Tarifa
 */
export function calcularCosto(kwh: number, tarifa: number): number {
  return kwh * tarifa;
}

/**
 * Fórmula 4: Consumo Total del Día
 * Suma de todos los consumos individuales
 */
export function calcularConsumoTotal(registros: RegistroConsumo[]): number {
  return registros.reduce((total, r) => total + r.consumo_kwh, 0);
}

/**
 * Fórmula 5: Balance de Fases
 * Calcula el porcentaje de desbalance entre fases
 * B = |Fₐ - Fᵦ| / (Fₐ + Fᵦ) × 100
 */
export function calcularBalanceFases(faseA: number, faseB: number): number {
  const diferencia = Math.abs(faseA - faseB);
  const total = faseA + faseB;
  if (total === 0) return 0;
  return (diferencia / total) * 100;
}

/**
 * Fórmula 6: Promedio de Consumo
 */
export function calcularPromedio(valores: number[]): number {
  if (valores.length === 0) return 0;
  return valores.reduce((sum, v) => sum + v, 0) / valores.length;
}

/**
 * Fórmula 7: Factor de Carga
 * Mide qué tan estable es el consumo
 */
export function calcularFactorCarga(promedio: number, maximo: number): number {
  if (maximo === 0) return 0;
  return promedio / maximo;
}

/**
 * Fórmula 8: Clasificación de Consumo (Z-Score)
 * Clasifica el consumo como estable, medio o pico
 */
export function clasificarConsumo(
  valor: number, 
  promedio: number, 
  desviacion: number
): 'estable' | 'medio' | 'pico' {
  if (desviacion === 0) return 'estable';
  const z = (valor - promedio) / desviacion;
  if (z > 2) return 'pico';
  if (z > 1) return 'medio';
  return 'estable';
}

/**
 * Fórmula 9: Derivada del Consumo
 * Mide la velocidad de cambio del consumo
 */
export function calcularDerivada(
  consumoActual: number, 
  consumoAnterior: number, 
  tiempoHoras: number = 1
): number {
  if (tiempoHoras === 0) return 0;
  return (consumoActual - consumoAnterior) / tiempoHoras;
}

/**
 * Fórmula 10: Gradiente de Consumo
 * Calcula los cambios entre valores consecutivos
 */
export function calcularGradiente(consumos: number[]): number[] {
  return consumos.map((v, i) => i > 0 ? v - consumos[i - 1] : 0);
}

/**
 * Calcula el consumo por hora para la gráfica de 24h
 */
export function calcularConsumoPorHora(registros: RegistroConsumo[]): ConsumoHora[] {
  const horas: number[] = Array(24).fill(0);
  
  registros.forEach(r => {
    const horaInicio = new Date(`2000-01-01T${r.hora_inicio}`).getHours();
    const horaFin = new Date(`2000-01-01T${r.hora_fin}`).getHours();
    
    // Distribuir el consumo entre las horas
    const horasActivas = horaFin >= horaInicio 
      ? horaFin - horaInicio 
      : (24 - horaInicio) + horaFin;
    
    if (horasActivas > 0) {
      const consumoPorHora = r.consumo_kwh / horasActivas;
      for (let h = horaInicio; h <= (horaFin > horaInicio ? horaFin : 23); h++) {
        horas[h] += consumoPorHora;
      }
      if (horaFin < horaInicio) {
        for (let h = 0; h <= horaFin; h++) {
          horas[h] += consumoPorHora;
        }
      }
    }
  });

  // Calcular promedio y desviación para clasificación
  const promedio = calcularPromedio(horas);
  const desviacion = Math.sqrt(
    horas.reduce((sum, h) => sum + Math.pow(h - promedio, 2), 0) / horas.length
  );

  return horas.map((kw, hora) => ({
    hora,
    kw: Math.round(kw * 100) / 100,
    estado_tramo: clasificarConsumo(kw, promedio, desviacion)
  }));
}

/**
 * Detecta el pico máximo de consumo
 */
export function detectarPicoConsumo(horas: ConsumoHora[]): { hora: number; kw: number } {
  const max = horas.reduce((max, h) => h.kw > max.kw ? h : max, horas[0]);
  return { hora: max.hora, kw: max.kw };
}

/**
 * Calcula el estado del sistema basado en consumo y balance
 * Incluye protección por desbalance de fases
 */
export function calcularEstadoSistema(
  consumoTotal: number, 
  balanceFases: number,
  capacidadMaxima: number = 50
): { estado: 'NORMAL' | 'MEDIO' | 'CRITICO' | 'DESBALANCE'; mensaje: string } {
  // Primero verificar desbalance (protección prioritaria)
  if (balanceFases > 40) {
    return { 
      estado: 'DESBALANCE', 
      mensaje: `¡DESBALANCE CRÍTICO! ${balanceFases.toFixed(1)}% de diferencia entre fases. El sistema se apagará en 5 segundos.` 
    };
  }
  
  const porcentajeCapacidad = (consumoTotal / capacidadMaxima) * 100;
  
  if (porcentajeCapacidad > 80 || balanceFases > 30) {
    return { 
      estado: 'CRITICO', 
      mensaje: 'Consumo crítico detectado. Considere reducir carga.' 
    };
  }
  if (porcentajeCapacidad > 60 || balanceFases > 20) {
    return { 
      estado: 'MEDIO', 
      mensaje: 'Consumo elevado. Monitoree el sistema.' 
    };
  }
  return { 
    estado: 'NORMAL', 
    mensaje: 'Sistema funcionando normalmente.' 
  };
}

/**
 * Genera recomendaciones automáticas basadas en el análisis
 */
export function generarRecomendacion(
  categoriaMayor: string,
  porcentaje: number,
  picoHora: number
): string {
  if (porcentaje > 40) {
    return `${categoriaMayor} representa el ${porcentaje.toFixed(0)}% del consumo. Se recomienda optimizar el uso de estos equipos.`;
  }
  if (picoHora >= 18 && picoHora <= 22) {
    return 'Se detectó pico de consumo en hora valle. Considere trasladar cargas a horas de menor demanda.';
  }
  return 'El sistema está operando dentro de parámetros normales.';
}

/**
 * Calcula desviación estándar
 */
export function calcularDesviacion(valores: number[]): number {
  if (valores.length === 0) return 0;
  const promedio = calcularPromedio(valores);
  const varianza = valores.reduce((sum, v) => sum + Math.pow(v - promedio, 2), 0) / valores.length;
  return Math.sqrt(varianza);
}

/**
 * Calcula la corriente a partir de potencia y voltaje
 * I = P / V
 */
export function calcularCorriente(potenciaW: number, voltaje: number): number {
  if (voltaje === 0) return 0;
  return potenciaW / voltaje;
}

/**
 * Calcula el consumo por categoría
 */
export function calcularConsumoPorCategoria(
  equipos: { id_categoria: number; potencia_w: number; activo: boolean }[]
): Record<number, number> {
  const consumos: Record<number, number> = {};
  
  equipos.forEach(e => {
    if (e.activo) {
      if (!consumos[e.id_categoria]) {
        consumos[e.id_categoria] = 0;
      }
      consumos[e.id_categoria] += e.potencia_w;
    }
  });
  
  return consumos;
}

/**
 * Calcula el consumo por habitación
 */
export function calcularConsumoPorHabitacion(
  equipos: { id_habitacion: number; potencia_w: number; activo: boolean }[]
): Record<number, number> {
  const consumos: Record<number, number> = {};
  
  equipos.forEach(e => {
    if (e.activo) {
      if (!consumos[e.id_habitacion]) {
        consumos[e.id_habitacion] = 0;
      }
      consumos[e.id_habitacion] += e.potencia_w;
    }
  });
  
  return consumos;
}
