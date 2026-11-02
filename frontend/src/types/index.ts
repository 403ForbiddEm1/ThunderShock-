// Tipos principales del sistema ThunderShock - Alineados con la base de datos

export interface Equipo {
  id_equipo: number;
  nombre_equipo: string;
  potencia_w: number;
  voltaje: number;
  corriente_a: number;
  id_categoria: number;
  id_habitacion: number;
  id_fase: number; // 901 = Fase A, 902 = Fase B, 903 = Fase A+B
  activo: boolean;
}

export interface Habitacion {
  id_habitacion: number;
  nombre: string;
  id_vivienda: number;
}

export interface Categoria {
  id_categoria: number;
  nombre_categoria: string;
}

export interface Fase {
  id_fase: number;
  nombre_fase: string;
  descripcion?: string;
}

export interface RegistroConsumo {
  id_registro?: number;
  id_equipo: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  minutos_activo: string; // formato time
  consumo_kwh: number;
}

export interface ConsumoDiario {
  id_consumo_diario?: number;
  id_vivienda: number;
  fecha: string;
  total_kwh: number;
  costo_bs: number;
  fase_a_kwh: number;
  fase_b_kwh: number;
  categoria_mayor_consumo: string;
  equipo_mayor_consumo: string;
}

export interface Usuario {
  id_usuario: number;
  nombre: string;
  correo: string;
  contraseña: string;
  rol: 'admin' | 'usuario';
  fecha_creacion: string;
  activo: boolean;
}

export interface Vivienda {
  id_vivienda: number;
  nombre_vivienda: string;
  direccion?: string;
  ciudad: string;
  id_usuario: number;
  fecha_creacion: string;
}

export interface KPIData {
  potencia_total: number;
  cargas_activas: number;
  consumo_diario_kwh: number;
  consumo_diario_bs: number;
  hora_pico: string;
  balance_fases: {
    fase_a: number;
    fase_b: number;
    diferencia: number;
  };
}

export interface ConsumoHora {
  hora: number;
  kw: number;
  estado_tramo: 'estable' | 'medio' | 'pico';
}

export interface DistribucionCategoria {
  categoria: string;
  porcentaje: number;
  kwh: number;
}

export interface EstadoSistema {
  estado: 'NORMAL' | 'MEDIO' | 'CRITICO' | 'DESBALANCE';
  mensaje?: string;
}

export type Tema = 'oscuro' | 'claro';
export type Pagina = 'home' | 'esquema' | 'cuadro-cargas' | 'historial' | 'modelo-matematico' | 'acerca';
