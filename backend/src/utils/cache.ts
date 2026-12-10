// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Caché TTL en Memoria (Optimización Neon)     ║
// ║  Reduce lecturas repetitivas, latencia y egress en Postgres  ║
// ╚══════════════════════════════════════════════════════════════╝

import { cacheOperationsTotal } from '../telemetry/metrics';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();

  constructor(
    private readonly name: string,
    private readonly defaultTtlMs: number,
    private readonly maxEntries = 500
  ) {}

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      cacheOperationsTotal.inc({ cache: this.name, result: 'miss' });
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      cacheOperationsTotal.inc({ cache: this.name, result: 'miss' });
      return undefined;
    }
    cacheOperationsTotal.inc({ cache: this.name, result: 'hit' });
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  async getOrSet(key: string, loader: () => Promise<T>, ttlMs = this.defaultTtlMs): Promise<T> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    const fresh = await loader();
    this.set(key, fresh, ttlMs);
    return fresh;
  }

  invalidate(key: string): void {
    this.store.delete(key);
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
  }
}

// Catálogos estáticos (categorías, fases) -> 10 minutos
export const catalogCache = new TtlCache<any>('catalog', 10 * 60 * 1000, 100);

// Resolución de vivienda por usuario -> 2 minutos
export const tenantCache = new TtlCache<number>('tenant', 2 * 60 * 1000, 1000);

// Tarifa eléctrica activa por vivienda -> 60 segundos
export const tarifaCache = new TtlCache<number>('tarifa', 60 * 1000, 200);
