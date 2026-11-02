import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  LayoutGrid, Droplets, Bed, UtensilsCrossed, Sofa, Wind, TrendingUp
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine
} from 'recharts';
import { getEsquema, getDashboard } from '@/services/api';

interface HabitacionConsumo {
  id: string;
  nombre: string;
  consumo_kw: number;
  estado: 'APAGADO' | 'VERDE' | 'AMARILLO' | 'ROJO';
  total_equipos: number;
  equipos_activos: number;
}

interface EsquemaResponse {
  habitaciones: HabitacionConsumo[];
  resumen: {
    consumo_total_kw: number;
    zona_mayor_consumo: string;
    zona_mayor_consumo_kw: number;
    distribucion: { nombre: string; porcentaje: number }[];
  };
}

const iconosPorHabitacion: Record<string, typeof LayoutGrid> = {
  'Habitacion 1': Bed,
  'Habitacion 2': Bed,
  'Baño': Droplets,
  'Lavanderia': Wind,
  'Sala comedor': Sofa,
  'Cocina': UtensilsCrossed,
};

function getColorPorConsumo(consumo: number, maxConsumo: number): string {
  const ratio = maxConsumo > 0 ? consumo / maxConsumo : 0;
  if (ratio === 0) return 'from-gray-500/30 to-gray-400/30 border-gray-400/30';
  if (ratio < 0.3) return 'from-blue-500/40 to-blue-400/40 border-blue-400/40';
  if (ratio < 0.6) return 'from-yellow-500/40 to-yellow-400/40 border-yellow-400/40';
  return 'from-red-500/50 to-red-400/50 border-red-400/50';
}

function getTextoPorConsumo(consumo: number, maxConsumo: number): string {
  const ratio = maxConsumo > 0 ? consumo / maxConsumo : 0;
  if (ratio === 0) return 'Sin consumo';
  if (ratio < 0.3) return 'Bajo consumo';
  if (ratio < 0.6) return 'Consumo medio';
  return 'Alto consumo';
}

interface RoomCardProps {
  habitacion: HabitacionConsumo;
  maxConsumo: number;
  onClick: () => void;
  onDoubleClick: () => void;
  className?: string;
}

function RoomCard({ habitacion, maxConsumo, onClick, onDoubleClick, className = '' }: RoomCardProps) {
  const Icono = iconosPorHabitacion[habitacion.nombre] || LayoutGrid;
  const colorClass = getColorPorConsumo(habitacion.consumo_kw, maxConsumo);
  const estadoTexto = getTextoPorConsumo(habitacion.consumo_kw, maxConsumo);

  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${colorClass} border-2 p-5 text-left transition-all cursor-pointer ${className}`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />
      <div className="relative z-10">
        <div className="flex items-start justify-between mb-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
            <Icono className="w-5 h-5 text-white" />
          </div>
          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
            habitacion.equipos_activos > 0 ? 'bg-green-500/30 text-green-400' : 'bg-white/10 text-white/50'
          }`}>
            {habitacion.equipos_activos} activo{habitacion.equipos_activos !== 1 ? 's' : ''}
          </div>
        </div>
        <h3 className="text-base font-bold text-white mb-1">{habitacion.nombre}</h3>
        <p className="text-xs text-white/70">{estadoTexto}</p>
        <div className="mt-3 flex items-baseline gap-1">
          <span className="text-xl font-bold text-white">{habitacion.consumo_kw.toFixed(2)}</span>
          <span className="text-sm text-white/60">kW</span>
        </div>
      </div>
    </motion.button>
  );
}

function HeatMapLegend() {
  const items = [
    { color: 'bg-gray-500', label: 'Sin datos / Apagado' },
    { color: 'bg-blue-500', label: 'Bajo consumo' },
    { color: 'bg-yellow-500', label: 'Consumo medio' },
    { color: 'bg-red-500', label: 'Alto consumo' },
  ];
  return (
    <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10">
      <span className="text-sm text-white/60">Leyenda:</span>
      {items.map(item => (
        <div key={item.label} className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${item.color}`} />
          <span className="text-xs text-white/70">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

const habitacionVacia = (id: string, nombre: string): HabitacionConsumo => ({
  id, nombre, consumo_kw: 0, estado: 'APAGADO', total_equipos: 0, equipos_activos: 0,
});

const LAYOUT_CASA = [
  { fila: 1, habitaciones: [
    { id: '101', nombre: 'Habitacion 1' },
    { id: '106', nombre: 'Baño' },
    { id: '102', nombre: 'Habitacion 2' },
    { id: '105', nombre: 'Lavanderia' },
  ]},
  { fila: 2, habitaciones: [
    { id: '103', nombre: 'Sala comedor' },
    { id: '104', nombre: 'Cocina' },
  ]},
];

interface EsquemaPageProps {
  onNavegar: (pagina: string) => void;
}

export function EsquemaPage({ onNavegar }: EsquemaPageProps) {
  const [habitacionesData, setHabitacionesData] = useState<HabitacionConsumo[]>([]);
  const [resumen, setResumen] = useState<EsquemaResponse['resumen'] | null>(null);
  const [consumoHorario, setConsumoHorario] = useState<{ hora: number; kw: number; estado: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarDatos = async () => {
    try {
      // Cargar esquema y gráfica en paralelo
      const [esquema, dashboard] = await Promise.all([
        getEsquema() as Promise<EsquemaResponse>,
        getDashboard() as Promise<any>,
      ]);
      setHabitacionesData(esquema.habitaciones);
      setResumen(esquema.resumen);
      setConsumoHorario(dashboard.consumo_horario || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar el mapa');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();

    // Auto-refresh cada 30 segundos
    const intervalo = setInterval(async () => {
      try {
        const [esquema, dashboard] = await Promise.all([
          getEsquema() as Promise<EsquemaResponse>,
          getDashboard() as Promise<any>,
        ]);
        setHabitacionesData(esquema.habitaciones);
        setResumen(esquema.resumen);
        setConsumoHorario(dashboard.consumo_horario || []);
      } catch (err) {
        console.error('Error en actualización automática del esquema:', err);
      }
    }, 30000);

    return () => clearInterval(intervalo);
  }, []);

  const habitacionMap = new Map(habitacionesData.map(h => [h.id, h]));
  const maxConsumo = resumen?.zona_mayor_consumo_kw || 1;
  const getHabitacion = (id: string, nombreFallback: string): HabitacionConsumo =>
    habitacionMap.get(id) ?? habitacionVacia(id, nombreFallback);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-white text-lg">Cargando mapa de consumo...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-400 text-lg">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 lg:p-8 pt-20 lg:pt-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <LayoutGrid className="w-7 h-7 text-blue-400" />
          Esquema - Mapa de Consumo
        </h1>
      </div>

      {/* Descripción */}
      <p className="text-white/60 max-w-3xl">
        Visualización del consumo eléctrico por zona.{' '}
        <span className="text-blue-400">Click</span> para ver detalles en Centro de Cargas.{' '}
        <span className="text-green-400">Doble click</span> para controlar dispositivos.
      </p>

      {/* Leyenda */}
      <HeatMapLegend />

      {/* Plano de la Casa */}
      <div className="space-y-4">
        <div className="grid grid-cols-4 gap-4">
          {LAYOUT_CASA[0].habitaciones.map(({ id, nombre }) => (
            <RoomCard
              key={id}
              habitacion={getHabitacion(id, nombre)}
              maxConsumo={maxConsumo}
              onClick={() => onNavegar(`cuadro-cargas?room=${id}`)}
              onDoubleClick={() => onNavegar(`home?room=${id}`)}
              className="min-h-[200px]"
            />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {LAYOUT_CASA[1].habitaciones.map(({ id, nombre }) => (
            <RoomCard
              key={id}
              habitacion={getHabitacion(id, nombre)}
              maxConsumo={maxConsumo}
              onClick={() => onNavegar(`cuadro-cargas?room=${id}`)}
              onDoubleClick={() => onNavegar(`home?room=${id}`)}
              className="min-h-[220px]"
            />
          ))}
        </div>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
          <p className="text-sm text-white/60 mb-1">Consumo Total</p>
          <p className="text-2xl font-bold text-white">{resumen?.consumo_total_kw.toFixed(2)} kW</p>
        </div>
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
          <p className="text-sm text-white/60 mb-1">Habitaciones Activas</p>
          <p className="text-2xl font-bold text-white">
            {habitacionesData.filter(h => h.consumo_kw > 0).length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
          <p className="text-sm text-white/60 mb-1">Zona Mayor Consumo</p>
          <p className="text-lg font-bold text-white capitalize">{resumen?.zona_mayor_consumo || 'N/A'}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
          <p className="text-sm text-white/60 mb-1">Pico de consumo</p>
          <p className="text-2xl font-bold text-white">{resumen?.zona_mayor_consumo_kw.toFixed(2)} kW</p>
        </div>
      </div>

      {/* Gráfica de Consumo 24h — igual que el Home */}
      <div className="rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 p-4 lg:p-6">
        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Consumo de las Últimas 24 Horas
        </h2>
        <div className="h-64 lg:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={consumoHorario}>
              <defs>
                <linearGradient id="colorConsumoEsquema" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis
                dataKey="hora"
                stroke="rgba(255,255,255,0.5)"
                tickFormatter={(v) => `${v}:00`}
                tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
              />
              <YAxis
                stroke="rgba(255,255,255,0.5)"
                tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                tickFormatter={(v) => `${v} kW`}
              />
              <Tooltip
                contentStyle={{ backgroundColor: 'rgba(15,23,42,0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff' }}
                formatter={(value: number) => [`${value} kW`, 'Consumo']}
                labelFormatter={(label) => `Hora: ${label}:00`}
              />
              <ReferenceLine y={3.5} stroke="#ef4444" strokeDasharray="3 3" />
              <Area type="monotone" dataKey="kw" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorConsumoEsquema)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center justify-center gap-6 mt-4 flex-wrap">
          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-green-500" /><span className="text-sm text-white/60">Estable</span></div>
          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-yellow-500" /><span className="text-sm text-white/60">Medio</span></div>
          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500" /><span className="text-sm text-white/60">Pico</span></div>
        </div>
      </div>
    </div>
  );
}