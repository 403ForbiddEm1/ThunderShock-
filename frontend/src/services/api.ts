// Servicio de API para conectar con el backend Node.js/MySQL

import type { Categoria, Fase, Usuario } from '@/types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

function getToken(): string | null {
  return localStorage.getItem('token');
}

async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: { ...headers, ...options?.headers },
  });

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
    }
    const error = await response.json().catch(() => ({ message: 'Error desconocido' }));
    throw new Error(error.mensaje || error.message || `Error ${response.status}`);
  }
  return response.json();
}

// ==================== AUTENTICACIÓN ====================
export async function login(usuario: string, contraseña: string, rol?: string) {
  return fetchAPI<{ usuario: Usuario; token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ usuario, contraseña, rol }),
  });
}

export async function register(datos: any) {
  return fetchAPI('/auth/register', { method: 'POST', body: JSON.stringify(datos) });
}

export async function getViviendas() {
  return fetchAPI('/auth/viviendas');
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
  return fetchAPI(`/toggle/${habitacionId}/${dispositivoId}`, { method: 'POST' });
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
  return fetchAPI(`/esquema/${habitacionId}/equipos`);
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
  return fetchAPI(`/cuadro-cargas/${habitacionId}`);
}

export async function createEquipoCuadroCargas(equipo: any) {
  return fetchAPI('/cuadro-cargas/equipos', {
    method: 'POST',
    body: JSON.stringify(equipo),
  });
}

export async function updateEquipoCuadroCargas(id: number, equipo: any) {
  return fetchAPI(`/cuadro-cargas/equipos/${id}`, {
    method: 'PUT',
    body: JSON.stringify(equipo),
  });
}

export async function deleteEquipoCuadroCargas(id: number) {
  return fetchAPI(`/cuadro-cargas/equipos/${id}`, { method: 'DELETE' });
}

export async function updateTarifa(tarifa_bs_kwh: number, tasa_dolar?: number) {
  return fetchAPI('/cuadro-cargas/tarifa', {
    method: 'PUT',
    body: JSON.stringify({ tarifa_bs_kwh, tasa_dolar }),
  });
}

// ==================== HISTORIAL ====================
export async function getHistorial(mes?: string) {
  const query = mes ? `?fecha=${mes}` : '';
  return fetchAPI(`/historial${query}`);
}

export async function getHistorialMensual() {
  return fetchAPI('/historial/mensual');
}

export async function getEquiposParaRegistro() {
  return fetchAPI('/historial/equipos');
}

export async function getHistorialDia(fecha: string) {
  return fetchAPI(`/historial/dia/${fecha}`);
}

export async function createRegistroHistorial(registro: any) {
  return fetchAPI('/historial/registro', {
    method: 'POST',
    body: JSON.stringify(registro),
  });
}

export async function updateRegistroHistorial(id: number, registro: any) {
  return fetchAPI(`/historial/registro/${id}`, {
    method: 'PUT',
    body: JSON.stringify(registro),
  });
}

export async function deleteRegistroHistorial(id: number) {
  return fetchAPI(`/historial/registro/${id}`, { method: 'DELETE' });
}

export async function getConsumoDiario(fecha: string) {
  return fetchAPI(`/historial/consumo-diario/${fecha}`);
}

export async function updateConsumoDiario(fecha: string, datos: any) {
  return fetchAPI(`/historial/consumo-diario/${fecha}`, {
    method: 'PUT',
    body: JSON.stringify(datos),
  });
}