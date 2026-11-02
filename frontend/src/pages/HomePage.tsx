import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Zap, Clock, Activity, Battery, DollarSign, TrendingUp,
  Power, Tv, Wind, Lightbulb, Laptop, Refrigerator,
  LayoutGrid, AlertTriangle, Droplets, Bed, UtensilsCrossed, Sofa
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, ReferenceLine
} from 'recharts';
import { KPICard, EmergencyButton } from '@/components/kpi';
import { getDashboard, toggleDispositivo, corteGeneral } from '@/services/api';

interface DashboardResponse {
  potencia_activa_kw: number;
  cargas_activas: number;
  cargas_totales: number;
  consumo_diario_kwh: number;
  consumo_diario_bs: number;
  tarifa_bs_kwh: number;
  hora_pico: string;
  fase_dominante: 'A' | 'B';
  desbalance_porcentaje: number;
  estado_sistema: 'NORMAL' | 'MEDIO' | 'CRITICO';
  consumo_horario: { hora: number; kw: number; estado: string }[];
  habitaciones: {
    id: string;
    nombre: string;
    dispositivos: {
      id: string;
      nombre: string;
      icono: string;
      potencia_w: number;
      activo: boolean;
      fase: string;
      referencia: string | null;
    }[];
    potencia_kw: number;
    estado: string;
  }[];
  balance_fases: { fase_a_kw: number; fase_b_kw: number; desbalance: number };
  distribucion_categorias: { categoria: string; porcentaje: number; color: string }[];
  recomendaciones: { id: string; tipo: string; mensaje: string }[];
}

const iconosPorNombre: Record<string, typeof Power> = {
  'Snowflake': Wind,
  'Tv': Tv,
  'Laptop': Laptop,
  'Lightbulb': Lightbulb,
  'Refrigerator': Refrigerator,
  'Plug': Power,
};

const iconosPorHabitacion: Record<string, typeof Power> = {
  'Habitacion 1': Bed,
  'Habitacion 2': Bed,
  'Baño': Droplets,
  'Lavanderia': Wind,
  'Sala comedor': Sofa,
  'Cocina': UtensilsCrossed,
};



interface DispositivoToggleProps {
  equipo: { id: string; nombre: string; icono: string; potencia_w: number; activo: boolean; fase: string };
  onToggle: () => void;
}

function DispositivoToggle({ equipo, onToggle }: DispositivoToggleProps) {
  const IconComponent = iconosPorNombre[equipo.icono] || Power;
  const encendido = equipo.activo;

  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onToggle}
      className={`flex items-center gap-3 p-3 rounded-xl transition-all w-full ${
        encendido ? 'bg-green-500/20 border border-green-500/30' : 'bg-white/5 border border-white/10'
      }`}
    >
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
        encendido ? 'bg-green-500/30' : 'bg-white/10'
      }`}>
        <IconComponent className={`w-5 h-5 ${encendido ? 'text-green-400' : 'text-white/50'}`} />
      </div>
      <div className="flex-1 text-left min-w-0">
        <p className={`text-sm font-medium truncate ${encendido ? 'text-white' : 'text-white/60'}`}>
          {equipo.nombre}
        </p>
        <p className="text-xs text-white/40">{equipo.potencia_w}W • {equipo.fase}</p>
      </div>
      <div className={`w-12 h-6 rounded-full p-1 flex-shrink-0 transition-colors ${
        encendido ? 'bg-green-500' : 'bg-white/20'
      }`}>
        <motion.div
          animate={{ x: encendido ? 24 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className="w-4 h-4 rounded-full bg-white"
        />
      </div>
    </motion.button>
  );
}

interface HabitacionCardProps {
  habitacion: DashboardResponse['habitaciones'][0];
  onToggleEquipo: (id: string) => void;
}

function HabitacionCard({ habitacion, onToggleEquipo }: HabitacionCardProps) {
  const Icono = iconosPorHabitacion[habitacion.nombre] || LayoutGrid;
  const equiposActivos = habitacion.dispositivos.filter(d => d.activo).length;
  const potenciaActiva = habitacion.dispositivos
    .filter(d => d.activo)
    .reduce((sum, d) => sum + d.potencia_w, 0) / 1000;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 p-4 flex flex-col"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
            <Icono className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">{habitacion.nombre}</h3>
            <p className="text-xs text-white/50">
              {potenciaActiva > 0 ? `${potenciaActiva.toFixed(2)} kW` : 'Sin consumo'}
            </p>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-medium ${
          equiposActivos > 0 ? 'bg-green-500/20 text-green-400' : 'bg-white/10 text-white/50'
        }`}>
          {equiposActivos}/{habitacion.dispositivos.length}
        </div>
      </div>
      <div className="flex-1 space-y-2">
        {habitacion.dispositivos.map(dispositivo => (
          <DispositivoToggle
            key={dispositivo.id}
            equipo={dispositivo}
            onToggle={() => onToggleEquipo(dispositivo.id)}
          />
        ))}
      </div>
    </motion.div>
  );
}

function AlertaDesbalance({ desbalance }: { desbalance: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-lg px-4"
    >
      <div className="bg-red-600/95 backdrop-blur-xl border border-red-500/50 rounded-2xl p-4 shadow-2xl shadow-red-500/30">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/30 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-bold text-lg">¡DESBALANCE CRÍTICO DETECTADO!</h3>
            <p className="text-white/80 text-sm mt-1">
              Desbalance de fases: <span className="font-bold">{desbalance.toFixed(1)}%</span>
            </p>
            <p className="text-white/70 text-sm mt-2">
              El sistema se apagará en 5 segundos para proteger la instalación eléctrica.
            </p>
            <div className="mt-3 w-full bg-red-800/50 rounded-full h-2 overflow-hidden">
              <motion.div
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: 5, ease: 'linear' }}
                className="h-full bg-white"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function HomePage() {
  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [desbalanceCritico, setDesbalanceCritico] = useState<number | null>(null);
  const [sistemaApagado, setSistemaApagado] = useState(false);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        setLoading(true);
        const dashboard = await getDashboard() as DashboardResponse;
        setDashboardData(dashboard);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar datos');
      } finally {
        setLoading(false);
      }
    };
    cargarDatos();

    // Actualizar cada 30 segundos
    const intervalo = setInterval(async () => {
      try {
        const dashboard = await getDashboard() as DashboardResponse;
        setDashboardData(dashboard);
      } catch (err) {
        console.error('Error al refrescar dashboard:', err);
      }
    }, 30000);

    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    if (dashboardData && dashboardData.desbalance_porcentaje > 40 && !sistemaApagado) {
      setDesbalanceCritico(dashboardData.desbalance_porcentaje);
      setTimeout(async () => {
        try {
          await corteGeneral();
          const dashboard = await getDashboard() as DashboardResponse;
          setDashboardData(dashboard);
          setSistemaApagado(true);
          setDesbalanceCritico(null);
        } catch (err) {
          console.error('Error al ejecutar corte general automático', err);
        }
      }, 5000);
    }
  }, [dashboardData, sistemaApagado]);

  const handleToggleEquipo = useCallback(async (dispositivoId: string) => {
    if (sistemaApagado || !dashboardData) return;

    setDashboardData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        habitaciones: prev.habitaciones.map(h => ({
          ...h,
          dispositivos: h.dispositivos.map(d =>
            d.id === dispositivoId ? { ...d, activo: !d.activo } : d
          )
        }))
      };
    });

    try {
      const habitacionId = dashboardData.habitaciones.find(h =>
        h.dispositivos.some(d => d.id === dispositivoId)
      )?.id;
      if (habitacionId) await toggleDispositivo(habitacionId, dispositivoId);
      const dashboard = await getDashboard() as DashboardResponse;
      setDashboardData(dashboard);
      setSistemaApagado(false);
    } catch (err) {
      console.error('Error al cambiar estado del dispositivo', err);
      const dashboard = await getDashboard() as DashboardResponse;
      setDashboardData(dashboard);
    }
  }, [dashboardData, sistemaApagado]);

  const handleCorteGeneral = useCallback(async () => {
    try {
      await corteGeneral();
      const dashboard = await getDashboard() as DashboardResponse;
      setDashboardData(dashboard);
      setSistemaApagado(true);
      setDesbalanceCritico(null);
    } catch (err) {
      console.error('Error al ejecutar corte general', err);
    }
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-white text-lg">Cargando dashboard...</div>
      </div>
    );
  }

  if (error || !dashboardData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-400 text-lg">Error: {error || 'No se pudieron cargar los datos'}</div>
      </div>
    );
  }

  // Dividir en filas de 4 — igual que el esquema
  const habitaciones = dashboardData.habitaciones;
  const filas: typeof habitaciones[] = [];
  for (let i = 0; i < habitaciones.length; i += 4) {
    filas.push(habitaciones.slice(i, i + 4));
  }

  return (
    <div className="p-4 lg:p-6 xl:p-8 pt-20 lg:pt-8">
      <AnimatePresence>
        {desbalanceCritico && <AlertaDesbalance desbalance={desbalanceCritico} />}
      </AnimatePresence>

      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
          <KPICard titulo="Potencia Total" valor={dashboardData.potencia_activa_kw.toFixed(2)} unidad="kW" icono={Zap} gradiente="azul" delay={0} />
          <KPICard titulo="Hora Pico" valor={dashboardData.hora_pico} icono={Clock} gradiente="verde" delay={0.1} />
          <KPICard titulo="Cargas Activas" valor={dashboardData.cargas_activas} icono={Activity} gradiente="naranja" delay={0.2} />
          <KPICard titulo="Consumo Diario" valor={dashboardData.consumo_diario_kwh.toFixed(2)} unidad="kWh" icono={Battery} gradiente="violeta" delay={0.3} />
          <KPICard titulo="Costo Diario" valor={dashboardData.consumo_diario_bs.toFixed(2)} unidad="Bs" icono={DollarSign} gradiente="cian" delay={0.4} />
        </div>

        {/* Botón de Emergencia */}
        <div className="max-w-md">
          <EmergencyButton onCorteGeneral={handleCorteGeneral} />
        </div>

        {/* Plano de la Casa */}
        <div>
          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <LayoutGrid className="w-5 h-5" />
            Plano de la Casa
          </h2>

          {/* Filas de hasta 4 habitaciones */}
          <div className="space-y-4">
            {filas.map((fila, i) => (
              <div
                key={i}
                className={`grid gap-4 ${
                  fila.length === 1 ? 'grid-cols-1 max-w-xs' :
                  fila.length === 2 ? 'grid-cols-1 sm:grid-cols-2' :
                  fila.length === 3 ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' :
                  'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {fila.map(habitacion => (
                  <HabitacionCard
                    key={habitacion.id}
                    habitacion={habitacion}
                    onToggleEquipo={handleToggleEquipo}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Gráfica de Consumo 24h */}
        <div className="rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 p-4 lg:p-6">
          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Consumo de las Últimas 24 Horas
          </h2>
          <div className="h-64 lg:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboardData.consumo_horario}>
                <defs>
                  <linearGradient id="colorConsumo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="hora" stroke="rgba(255,255,255,0.5)" tickFormatter={(v) => `${v}:00`} tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }} />
                <YAxis stroke="rgba(255,255,255,0.5)" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }} tickFormatter={(v) => `${v} kW`} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'rgba(15,23,42,0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff' }}
                  formatter={(value: number) => [`${value} kW`, 'Consumo']}
                  labelFormatter={(label) => `Hora: ${label}:00`}
                />
                <ReferenceLine y={3.5} stroke="#ef4444" strokeDasharray="3 3" />
                <Area type="monotone" dataKey="kw" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorConsumo)" />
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
    </div>
  );
}