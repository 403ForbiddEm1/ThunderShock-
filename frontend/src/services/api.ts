// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Cliente HTTP Seguro (PostgreSQL / Prisma)    ║
// ║  SessionStorage, validación JWT exp, Timeout, X-Request-Id   ║
// ║  y codificación anti-inyección en parámetros de ruta/query   ║
// ╚══════════════════════════════════════════════════════════════╝

import type { Categoria, Fase, Usuario } from '@/types';

const RAW_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 12000;

export const AUTH_UNAUTHORIZED_EVENT = 'thundershock:unauthorized';
const TOKEN_STORAGE_KEY = 'ts_auth_token';

export interface DecodedJwtClaims {
  id: number;
  nombre: string;
  correo: string;
  rol: 'admin' | 'usuario';
  id_vivienda?: number;
  exp?: number;
  iat?: number;
}

/**
 * Decodifica de forma segura el payload Base64URL de un JWT y valida su estructura.
 */
export function decodeJwtClaims(token: string): DecodedJwtClaims | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    const parsed = JSON.parse(jsonPayload);
    if (
      typeof parsed?.id !== 'number' ||
      typeof parsed?.nombre !== 'string' ||
      typeof parsed?.correo !== 'string' ||
      (parsed?.rol !== 'admin' && parsed?.rol !== 'usuario')
    ) {
      return null;
    }

    return parsed as DecodedJwtClaims;
  } catch {
    return null;
  }
}

export function isJwtExpired(claims: DecodedJwtClaims, skewSeconds = 5): boolean {
  if (!claims.exp) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  return claims.exp <= nowSec + skewSeconds;
}

export function saveAuthToken(token: string): void {
  // Limpiar cualquier credencial legacy insegura en localStorage
  localStorage.removeItem('token');
  localStorage.removeItem('usuario');
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAuthSession(notify = false): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem('token');
  localStorage.removeItem('usuario');
  if (notify && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
  }
}

export function getValidToken(): string | null {
  // Migración suave si quedaba un token previo en localStorage en la pestaña actual
  const legacyToken = localStorage.getItem('token');
  if (legacyToken && !sessionStorage.getItem(TOKEN_STORAGE_KEY)) {
    saveAuthToken(legacyToken);
  }

  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token) return null;

  const claims = decodeJwtClaims(token);
  if (!claims || isJwtExpired(claims)) {
    clearAuthSession(true);
    return null;
  }

  return token;
}

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

async function fetchAPI<T>(
  endpoint: string,
  options?: RequestInit & { skipAuth?: boolean; timeoutMs?: number }
): Promise<T> {
  const { skipAuth = false, timeoutMs = REQUEST_TIMEOUT_MS, ...fetchOptions } = options || {};
  const token = skipAuth ? null : getValidToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Request-Id': generateRequestId(),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      credentials: 'omit',
      signal: controller.signal,
      headers: {
        ...headers,
        ...(fetchOptions.headers as Record<string, string> | undefined),
      },
    });

    if (!response.ok) {
      if (response.status === 401 && !skipAuth) {
        clearAuthSession(true);
      }
      const errorBody = await response
        .json()
        .catch(() => ({ mensaje: 'Error de comunicación con el servidor' }));
      throw new Error(
        errorBody.mensaje || errorBody.message || `Error HTTP ${response.status}`
      );
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con el servidor');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ==================== SALUD / ARRANQUE ====================
export async function checkBackendHealth(): Promise<boolean> {
  try {
    await fetchAPI<{ status: string }>('/health', {
      skipAuth: true,
      timeoutMs: 3500,
    });
    return true;
  } catch {
    return false;
  }
}

// ==================== AUTENTICACIÓN ====================
export async function login(usuario: string, contraseña: string, rol?: string) {
  return fetchAPI<{ usuario: Usuario; token: string }>('/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({
      usuario: usuario.trim(),
      contraseña,
      ...(rol ? { rol } : {}),
    }),
  });
}

export async function register(datos: {
  nombre: string;
  correo: string;
  contraseña: string;
  rol: 'admin' | 'usuario';
  clave_secreta?: string;
  id_vivienda?: number;
}) {
  return fetchAPI<{ usuario: Usuario; token: string; mensaje: string }>('/auth/register', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({
      ...datos,
      nombre: datos.nombre.trim(),
      correo: datos.correo.trim().toLowerCase(),
    }),
  });
}

export async function getViviendas() {
  return fetchAPI<Array<{ id_vivienda: number; nombre_vivienda: string; ciudad: string }>>(
    '/auth/viviendas',
    { skipAuth: true }
  );
}

// ==================== DASHBOARD / HOME ====================
export async function getDashboard() {
  return fetchAPI('/dashboard');
}

export async function getEstadoHabitaciones() {
  return fetchAPI('/estado-habitaciones');
}

export async function getAnalisis() {
  return fetchAPI('/analisis');
}

export async function toggleDispositivo(habitacionId: string, dispositivoId: string) {
  const hab = encodeURIComponent(habitacionId);
  const disp = encodeURIComponent(dispositivoId);
  return fetchAPI(`/toggle/${hab}/${disp}`, { method: 'POST' });
}

export async function corteGeneral() {
  return fetchAPI('/corte-general', { method: 'POST' });
}

export async function corteDesbalance() {
  return fetchAPI('/corte-desbalance', { method: 'POST' });
}

// ==================== ESQUEMA ====================
export async function getEsquema() {
  return fetchAPI('/esquema');
}

export async function getEquiposHabitacion(habitacionId: string) {
  return fetchAPI(`/esquema/${encodeURIComponent(habitacionId)}/equipos`);
}

// ==================== CUADRO DE CARGAS ====================
export async function getCuadroCargas() {
  return fetchAPI('/cuadro-cargas');
}

export async function getCategorias() {
  return fetchAPI<Categoria[]>('/cuadro-cargas/categorias');
}

export async function getFases() {
  return fetchAPI<Fase[]>('/cuadro-cargas/fases');
}

export async function getCuadroCargasHabitacion(habitacionId: string) {
  return fetchAPI(`/cuadro-cargas/${encodeURIComponent(habitacionId)}`);
}

export async function createEquipoCuadroCargas(equipo: Record<string, unknown>) {
  return fetchAPI('/cuadro-cargas/equipos', {
    method: 'POST',
    body: JSON.stringify(equipo),
  });
}

export async function updateEquipoCuadroCargas(id: number, equipo: Record<string, unknown>) {
  return fetchAPI(`/cuadro-cargas/equipos/${encodeURIComponent(String(id))}`, {
    method: 'PUT',
    body: JSON.stringify(equipo),
  });
}

export async function deleteEquipoCuadroCargas(id: number) {
  return fetchAPI(`/cuadro-cargas/equipos/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
  });
}

export async function updateTarifa(tarifa_bs_kwh: number, tasa_dolar?: number) {
  return fetchAPI('/cuadro-cargas/tarifa', {
    method: 'PUT',
    body: JSON.stringify({ tarifa_bs_kwh, tasa_dolar }),
  });
}

// ==================== HISTORIAL ====================
export async function getHistorial(mes?: string) {
  const query = mes ? `?fecha=${encodeURIComponent(mes)}` : '';
  return fetchAPI(`/historial${query}`);
}

export async function getHistorialMensual() {
  return fetchAPI('/historial/mensual');
}

export async function getEquiposParaRegistro() {
  return fetchAPI('/historial/equipos');
}

export async function getHistorialDia(fecha: string) {
  return fetchAPI(`/historial/dia/${encodeURIComponent(fecha)}`);
}

export async function createRegistroHistorial(registro: Record<string, unknown>) {
  return fetchAPI('/historial/registro', {
    method: 'POST',
    body: JSON.stringify(registro),
  });
}

export async function updateRegistroHistorial(id: number, registro: Record<string, unknown>) {
  return fetchAPI(`/historial/registro/${encodeURIComponent(String(id))}`, {
    method: 'PUT',
    body: JSON.stringify(registro),
  });
}

export async function deleteRegistroHistorial(id: number) {
  return fetchAPI(`/historial/registro/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
  });
}

export async function getConsumoDiario(fecha: string) {
  return fetchAPI(`/historial/consumo-diario/${encodeURIComponent(fecha)}`);
}

export async function updateConsumoDiario(fecha: string, datos: Record<string, unknown>) {
  return fetchAPI(`/historial/consumo-diario/${encodeURIComponent(fecha)}`, {
    method: 'PUT',
    body: JSON.stringify(datos),
  });
}
