// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Interfaces TypeScript                       ║
// ╚══════════════════════════════════════════════════════════════╝

// ─── USUARIO ────────────────────────────────────────────────────
export interface Usuario {
  id_usuario: number;
  nombre: string;
  correo: string;
  contraseña: string;
  rol: 'admin' | 'usuario';
  fecha_creacion: string;
  activo: number;
}

// ─── VIVIENDA ───────────────────────────────────────────────────
export interface Vivienda {
  id_vivienda: number;
  nombre_vivienda: string;
  direccion: string;
  ciudad: string;
  id_usuario: number;
  fecha_creacion: string;
}

// ─── HABITACIÓN ─────────────────────────────────────────────────
export interface Habitacion {
  id_habitacion: number;
  nombre: string;
  id_vivienda: number;
}

// ─── EQUIPO ─────────────────────────────────────────────────────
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
  activo: number;
}

// ─── CATEGORÍA ──────────────────────────────────────────────────
export interface Categoria {
  id_categoria: number;
  nombre_categoria: string;
}

// ─── FASE ───────────────────────────────────────────────────────
export interface Fase {
  id_fase: number;
  nombre_fase: string;
  descripcion: string;
}

// ─── REGISTRO DE CONSUMO ────────────────────────────────────────
export interface RegistroConsumo {
  id_registro: number;
  id_equipo: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  minutos_activo: string;
  consumo_kwh: number;
  creado_en: string;
}

// ─── CONSUMO DIARIO ─────────────────────────────────────────────
export interface ConsumoDiario {
  id_consumo_diario: number;
  id_vivienda: number;
  fecha: string;
  total_kwh: number;
  tarifa_bs: number;
  tasa_dolar: number;
  costo_bs: number;
  costo_usd: number;
  fase_a_kwh: number;
  fase_b_kwh: number;
  categoria_mayor_consumo: string;
  equipo_mayor_consumo: string;
  creado_en: string;
}

// ─── REGISTRO CON JOINS (para consultas con datos relacionados) ──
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

// ─── EQUIPO CON JOINS ───────────────────────────────────────────
export interface EquipoCompleto extends Equipo {
  nombre_habitacion: string;
  nombre_categoria: string;
  nombre_fase: string;
}

// ─── RESPUESTAS DE LA API ───────────────────────────────────────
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

// ─── JWT PAYLOAD ────────────────────────────────────────────────
export interface JwtPayload {
  id: number;
  nombre: string;
  correo: string;
  rol: 'admin' | 'usuario';
}
