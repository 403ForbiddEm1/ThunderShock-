// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Servicio de Tarifa Eléctrica con Caché       ║
// ╚══════════════════════════════════════════════════════════════╝

import prisma from '../config/prisma';
import { tarifaCache } from '../utils/cache';

const DEFAULT_TARIFA_BS = 9.5;

export async function obtenerTarifaActual(viviendaId: number): Promise<number> {
  return tarifaCache.getOrSet(`tarifa:${viviendaId}`, async () => {
    const ultimo = await prisma.consumoDiario.findFirst({
      where: {
        id_vivienda: viviendaId,
        OR: [{ tarifa_bs: { gt: 0 } }, { total_kwh: { gt: 0 } }],
      },
      orderBy: { fecha: 'desc' },
      select: {
        tarifa_bs: true,
        costo_bs: true,
        total_kwh: true,
      },
    });

    if (!ultimo) return DEFAULT_TARIFA_BS;

    const tarifaBs = Number(ultimo.tarifa_bs ?? 0);
    if (tarifaBs > 0) return tarifaBs;

    const costoBs = Number(ultimo.costo_bs ?? 0);
    const totalKwh = Number(ultimo.total_kwh ?? 0);
    if (costoBs > 0 && totalKwh > 0) {
      return Number((costoBs / totalKwh).toFixed(2));
    }

    return DEFAULT_TARIFA_BS;
  });
}

export function invalidarCacheTarifa(viviendaId: number): void {
  tarifaCache.invalidate(`tarifa:${viviendaId}`);
}
