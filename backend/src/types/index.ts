// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Interfaces TypeScript                       ║
// ╚══════════════════════════════════════════════════════════════╝

export interface Usuario {
  id_usuario: number;
  nombre: string;
  correo: string;
  contraseña?: string;
  rol: 'admin' | 'usuario';
  fecha_creacion: string | Date;
  activo: boolean;
}

export interface Vivienda {
  id_vivienda: number;
  nombre_vivienda: string;
  direccion: string | null;
  ciudad: string;
  id_usuario: number;
  fecha_creacion: string | Date;
}

export interface Habitacion {
  id_habitacion: number;
  nombre: string;
  id_vivienda: number;
}

export interface Equipo {
  id_equipo: number;
  nombre_equipo: string;
  potencia_w: number;
  voltaje: number;
  corriente_a: number;
  referencia: string | null;
  id_categoria: number;
  id_habitacion: number;
  id_fase: number;
  activo: boolean;
  hora_encendido?: Date | null;
}

export interface Categoria {
  id_categoria: number;
  nombre_categoria: string;
}

export interface Fase {
  id_fase: number;
  nombre_fase: string;
  descripcion: string | null;
}

export interface RegistroConsumo {
  id_registro: number;
  id_equipo: number;
  fecha: string | Date;
  hora_inicio: string | Date;
  hora_fin: string | Date;
  minutos_activo: string;
  consumo_kwh: number;
  creado_en: string | Date;
}

export interface ConsumoDiario {
  id_consumo_diario: number;
  id_vivienda: number;
  fecha: string | Date;
  total_kwh: number;
  tarifa_bs: number;
  tasa_dolar: number | null;
  costo_bs: number;
  costo_usd: number | null;
  fase_a_kwh: number;
  fase_b_kwh: number;
  categoria_mayor_consumo: string;
  equipo_mayor_consumo: string;
  creado_en: string | Date;
}

export interface RegistroConsumoCompleto extends RegistroConsumo {
  nombre_equipo: string;
  potencia_w: number;
  voltaje: number;
  corriente_a: number;
  id_fase: number;
  nombre_categoria: string;
  nombre_fase: string;
  nombre_habitacion: string;
  id_habitacion: number;
  id_categoria: number;
}

export interface EquipoCompleto extends Equipo {
  nombre_habitacion: string;
  nombre_categoria: string;
  nombre_fase: string;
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

export interface DistribucionCategoria {
  categoria: string;
  porcentaje: number;
  color: string;
}

export interface Recomendacion {
  id: string;
  tipo: 'info' | 'warning' | 'success';
  mensaje: string;
}

export interface JwtPayload {
  id: number;
  nombre: string;
  correo: string;
  rol: 'admin' | 'usuario';
  id_vivienda?: number;
}
