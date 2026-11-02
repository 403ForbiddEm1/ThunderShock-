import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  History, ChevronLeft, ChevronRight, Calendar,
  Edit2, Save, X, Trash2, TrendingUp, Zap, DollarSign, Activity,
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, BarChart, Bar, Cell
} from 'recharts';
import { KPICard } from '@/components/kpi';
import { 
  getHistorial, getHistorialDia, getEquiposParaRegistro,
  updateRegistroHistorial, deleteRegistroHistorial,
  getConsumoDiario, updateConsumoDiario,
} from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type VistaHistorial = 'semanal' | 'mensual';

interface DiaMes {
  dia: number;
  kwh: number;
  costo: number;
  nivel: 'sin_datos' | 'bajo' | 'medio' | 'alto';
}

interface ConsumoDiario {
  id_consumo_diario?: number;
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
}

interface HistorialDiaResponse {
  fecha: string;
  total_kwh: number;
  total_bs: number;
  tarifa: number;
  hora_pico: string;
  equipo_mayor_consumo: string;
  estado_sistema: string;
  consumo_horario: { hora: number; kw: number; estado: string }[];
  distribucion_categorias: { categoria: string; porcentaje: number; color: string }[];
  balance_fases: { fase_a_kwh: number; fase_b_kwh: number; desbalance: number };
  recomendaciones: any[];
  registros: {
    id: number;
    id_equipo: number;
    equipo: string;
    habitacion: string;
    categoria: string;
    hora_inicio: string;
    hora_fin: string;
    minutos_activo: string;
    consumo_kwh: number;
    potencia_w: number;
    fase: string;
    costo_bs: number;
  }[];
}

function formatHora(datetimeStr: string): string {
  if (!datetimeStr) return '—';
  // Formato ISO: "2026-03-16T05:30:00.000Z"
  if (datetimeStr.includes('T')) {
    return datetimeStr.split('T')[1].slice(0, 5);
  }
  // Formato MySQL: "2026-03-16 05:30:00"
  if (datetimeStr.includes(' ')) {
    return datetimeStr.split(' ')[1].slice(0, 5);
  }
  // Solo hora: "05:30:00"
  return datetimeStr.slice(0, 5);
}

function GlassCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className={`rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 shadow-xl shadow-black/20 ${className}`}
    >
      {children}
    </motion.div>
  );
}

function DiaCalendario({ dia, consumo, maxConsumo, onClick }: { dia: number; consumo: number; maxConsumo: number; onClick: () => void }) {
  const ratio = maxConsumo > 0 ? consumo / maxConsumo : 0;
  let bg = 'bg-white/5 hover:bg-white/10';
  if (consumo > 0) {
    if (ratio < 0.4) bg = 'bg-green-500/20 hover:bg-green-500/30';
    else if (ratio < 0.7) bg = 'bg-yellow-500/20 hover:bg-yellow-500/30';
    else bg = 'bg-red-500/20 hover:bg-red-500/30';
  }
  return (
    <motion.button
      whileHover={{ scale: 1.08, y: -1 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`aspect-square rounded-xl ${bg} border border-white/10 flex flex-col items-center justify-center p-1 transition-all`}
    >
      <span className="text-sm font-medium text-white">{dia}</span>
      {consumo > 0 && <span className="text-xs text-white/50 leading-none">{consumo.toFixed(1)}</span>}
    </motion.button>
  );
}

function DiaVacio() { return <div className="aspect-square" />; }

export function HistorialPage() {
  const [fechaActual, setFechaActual] = useState(new Date());
  const [vista, setVista] = useState<VistaHistorial>('mensual');
  const [diaSeleccionado, setDiaSeleccionado] = useState<Date | null>(null);

  const [historialMensual, setHistorialMensual] = useState<DiaMes[]>([]);
  const [historialDia, setHistorialDia] = useState<HistorialDiaResponse | null>(null);
  const [consumoDiarioData, setConsumoDiarioData] = useState<ConsumoDiario | null>(null);
  const [equiposRegistro, setEquiposRegistro] = useState<any[]>([]);

  const [loading, setLoading] = useState(false);
  const [loadingDia, setLoadingDia] = useState(false);
  const [errorDia, setErrorDia] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editandoConsumo, setEditandoConsumo] = useState(false);
  const [consumoEdit, setConsumoEdit] = useState<Partial<ConsumoDiario>>({});

  const [dialogOpen, setDialogOpen] = useState(false);
  const [registroEditando, setRegistroEditando] = useState<any>(null);
  const [equipoSeleccionado, setEquipoSeleccionado] = useState<string>('');

  useEffect(() => {
    const cargar = async () => {
      setLoading(true);
      setError(null);
      try {
        const mes = `${fechaActual.getFullYear()}-${String(fechaActual.getMonth() + 1).padStart(2, '0')}`;
        const data = await getHistorial(mes) as { dias: DiaMes[] };
        setHistorialMensual(data.dias || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar historial');
      } finally {
        setLoading(false);
      }
    };
    cargar();
  }, [fechaActual]);

  useEffect(() => {
    getEquiposParaRegistro()
      .then((data: any) => setEquiposRegistro(data))
      .catch(() => setEquiposRegistro([]));
  }, []);

  const kpisPeriodo = useMemo(() => {
    if (!historialMensual.length) return { total: 0, promedio: 0, maximo: 0, costoTotal: 0 };
    const diasConDatos = historialMensual.filter(d => d.kwh > 0);
    const total = historialMensual.reduce((s, d) => s + d.kwh, 0);
    const promedio = diasConDatos.length > 0 ? total / diasConDatos.length : 0;
    const maximo = Math.max(...historialMensual.map(d => d.kwh), 0);
    const costoTotal = historialMensual.reduce((s, d) => s + d.costo, 0);
    return { total, promedio, maximo, costoTotal };
  }, [historialMensual]);

  const datosGrafico = useMemo(() => {
    const datos = vista === 'semanal' ? historialMensual.slice(-7) : historialMensual;
    return datos.map(d => ({ label: String(d.dia), consumo: d.kwh, costo: d.costo }));
  }, [historialMensual, vista]);

  const { diasCalendario, offsetInicio } = useMemo(() => {
    const year = fechaActual.getFullYear();
    const month = fechaActual.getMonth();
    const diasEnMes = new Date(year, month + 1, 0).getDate();
    const primerDia = new Date(year, month, 1).getDay();
    const dias = Array.from({ length: diasEnMes }, (_, i) => {
      const diaNum = i + 1;
      const diaData = historialMensual.find(d => d.dia === diaNum);
      return { dia: diaNum, consumo: diaData?.kwh || 0 };
    });
    return { diasCalendario: dias, offsetInicio: primerDia };
  }, [fechaActual, historialMensual]);

  const maxConsumoMes = Math.max(...diasCalendario.map(d => d.consumo), 1);

  const handleDiaClick = async (dia: number) => {
    const fecha = new Date(fechaActual.getFullYear(), fechaActual.getMonth(), dia);
    setDiaSeleccionado(fecha);
    setLoadingDia(true);
    setErrorDia(null);
    setHistorialDia(null);
    setConsumoDiarioData(null);
    setEditandoConsumo(false);

    const fechaStr = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

    try {
      // Cargar ambos en paralelo, sin que uno falle al otro
      const [diaData, consumoData] = await Promise.allSettled([
        getHistorialDia(fechaStr) as Promise<HistorialDiaResponse>,
        getConsumoDiario(fechaStr),
      ]);

      if (diaData.status === 'fulfilled') {
        setHistorialDia(diaData.value);
      } else {
        setErrorDia('No se pudieron cargar los datos del día');
      }

      if (consumoData.status === 'fulfilled' && consumoData.value) {
        // CORRECCIÓN: MySQL devuelve números como strings, parsear antes de usar
        const raw = consumoData.value as any;
        setConsumoDiarioData({
          ...raw,
          total_kwh: parseFloat(raw.total_kwh) || 0,
          tarifa_bs: parseFloat(raw.tarifa_bs) || 0,
          tasa_dolar: parseFloat(raw.tasa_dolar) || 0,
          costo_bs: parseFloat(raw.costo_bs) || 0,
          costo_usd: parseFloat(raw.costo_usd) || 0,
          fase_a_kwh: parseFloat(raw.fase_a_kwh) || 0,
          fase_b_kwh: parseFloat(raw.fase_b_kwh) || 0,
        });
      }
    } catch {
      setErrorDia('Error al cargar los datos del día');
    } finally {
      setLoadingDia(false);
    }
  };

  const handleGuardarConsumo = async () => {
    if (!diaSeleccionado || !consumoEdit) return;
    const fechaStr = `${diaSeleccionado.getFullYear()}-${String(diaSeleccionado.getMonth() + 1).padStart(2, '0')}-${String(diaSeleccionado.getDate()).padStart(2, '0')}`;
    try {
      await updateConsumoDiario(fechaStr, consumoEdit);
      const data = await getConsumoDiario(fechaStr) as ConsumoDiario;
      setConsumoDiarioData(data);
      setEditandoConsumo(false);
    } catch {
      alert('Error al guardar');
    }
  };

  const recargarDia = async () => {
    if (!historialDia) return;
    try {
      const data = await getHistorialDia(historialDia.fecha) as HistorialDiaResponse;
      setHistorialDia(data);
    } catch { /* silencioso */ }
  };

  const handleEditarRegistro = (registro: any) => {
    setRegistroEditando({ ...registro });
    setEquipoSeleccionado(registro.id_equipo?.toString() || '');
    setDialogOpen(true);
  };

  const handleGuardarRegistro = async () => {
    if (!registroEditando || !historialDia) return;
    try {
      await updateRegistroHistorial(registroEditando.id, {
        id_equipo: parseInt(equipoSeleccionado),
        fecha: historialDia.fecha,
        hora_inicio: registroEditando.hora_inicio,
        hora_fin: registroEditando.hora_fin,
        minutos_activo: registroEditando.minutos_activo,
        consumo_kwh: registroEditando.consumo_kwh,
      });
      await recargarDia();
      setDialogOpen(false);
    } catch { alert('Error al guardar el registro'); }
  };

  const handleEliminarRegistro = async (id: number) => {
    if (!confirm('¿Eliminar este registro?')) return;
    try {
      await deleteRegistroHistorial(id);
      if (historialDia) {
        setHistorialDia({ ...historialDia, registros: historialDia.registros.filter(r => r.id !== id) });
      }
    } catch { alert('Error al eliminar el registro'); }
  };

  const cambiarMes = (dir: number) => {
    setFechaActual(prev => {
      const nueva = new Date(prev);
      nueva.setMonth(nueva.getMonth() + dir);
      return nueva;
    });
  };

  // ─── VISTA DETALLE DÍA ───────────────────────────────────────
  if (diaSeleccionado) {
    const fechaLabel = diaSeleccionado.toLocaleDateString('es-ES', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });

    const volverAtras = () => {
      setDiaSeleccionado(null);
      setHistorialDia(null);
      setConsumoDiarioData(null);
      setErrorDia(null);
    };

    const Header = () => (
      <div className="flex items-center gap-4">
        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={volverAtras}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur-sm border border-white/10 text-white transition-all">
          <ChevronLeft className="w-5 h-5" />
        </motion.button>
        <div>
          <h1 className="text-2xl font-bold text-white">Historial / Día</h1>
          <p className="text-white/50 capitalize">{fechaLabel}</p>
        </div>
      </div>
    );

    if (loadingDia) {
      return (
        <div className="p-6 lg:p-8 pt-20 lg:pt-8 space-y-6">
          <Header />
          <div className="flex items-center justify-center py-24">
            <p className="text-white/40">Cargando detalles del día...</p>
          </div>
        </div>
      );
    }

    if (errorDia || !historialDia) {
      return (
        <div className="p-6 lg:p-8 pt-20 lg:pt-8 space-y-6">
          <Header />
          <GlassCard className="flex flex-col items-center justify-center py-24 text-center">
            <History className="w-16 h-16 text-white/15 mb-4" />
            <p className="text-white/40 text-lg">Sin registros para este día</p>
            <p className="text-white/25 text-sm mt-2">Los registros se generan al apagar equipos encendidos</p>
          </GlassCard>
        </div>
      );
    }

    const sinRegistros = !historialDia.registros || historialDia.registros.length === 0;

    return (
      <div className="space-y-6 p-6 lg:p-8 pt-20 lg:pt-8">
        <Header />

        {/* KPIs del día */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { titulo: 'Consumo Total', valor: historialDia.total_kwh.toFixed(2), unidad: 'kWh', icono: Zap, gradiente: 'azul' },
            { titulo: 'Costo Total', valor: historialDia.total_bs.toFixed(2), unidad: 'Bs', icono: DollarSign, gradiente: 'rosa' },
            { titulo: 'Mayor Consumo', valor: historialDia.equipo_mayor_consumo, icono: Activity, gradiente: 'naranja' },
            { titulo: 'Hora Pico', valor: historialDia.hora_pico, icono: Calendar, gradiente: 'morado' },
          ].map((kpi, i) => (
            <motion.div key={kpi.titulo} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
              <KPICard {...kpi} />
            </motion.div>
          ))}
        </div>

        {/* Gráfica por hora */}
        <GlassCard className="p-6">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-400" />
            Consumo por Hora
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historialDia.consumo_horario}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="hora" stroke="rgba(255,255,255,0.3)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} tickFormatter={(h) => `${h}h`} />
                <YAxis stroke="rgba(255,255,255,0.3)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(10,15,30,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff', backdropFilter: 'blur(12px)' }} labelFormatter={(h) => `${h}:00`} />
                <Bar dataKey="kw" radius={[4, 4, 0, 0]}>
                  {historialDia.consumo_horario.map((entry, index) => (
                    <Cell key={index} fill={entry.kw > 1.5 ? 'rgba(239,68,68,0.8)' : entry.kw > 0.8 ? 'rgba(245,158,11,0.8)' : 'rgba(59,130,246,0.8)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Balance de fases */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Fase A', valor: `${(historialDia.balance_fases?.fase_a_kwh || 0).toFixed(3)} kWh`, color: 'from-blue-500/15 to-blue-400/5 border-blue-500/20' },
            { label: 'Fase B', valor: `${(historialDia.balance_fases?.fase_b_kwh || 0).toFixed(3)} kWh`, color: 'from-purple-500/15 to-purple-400/5 border-purple-500/20' },
            {
              label: 'Desbalance',
              valor: `${(historialDia.balance_fases?.desbalance || 0).toFixed(1)}%`,
              color: (historialDia.balance_fases?.desbalance || 0) > 20
                ? 'from-red-500/15 to-red-400/5 border-red-500/20'
                : 'from-green-500/15 to-green-400/5 border-green-500/20'
            },
          ].map((item, i) => (
            <motion.div key={item.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.06 }}
              className={`p-4 rounded-2xl bg-gradient-to-br ${item.color} backdrop-blur-sm border`}>
              <p className="text-xs text-white/50 mb-1">{item.label}</p>
              <p className="text-lg font-bold text-white">{item.valor}</p>
            </motion.div>
          ))}
        </div>

        {/* ── SECCIÓN 1: Resumen diario editable ────────────────── */}
        <GlassCard className="overflow-hidden">
          <div className="p-5 border-b border-white/8 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-yellow-400" />
                Resumen del Día
              </h2>
              <p className="text-xs text-white/35 mt-0.5">Datos consolidados del consumo diario</p>
            </div>
            {!editandoConsumo ? (
              <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
                onClick={() => { setEditandoConsumo(true); setConsumoEdit({ ...consumoDiarioData }); }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 text-white/60 hover:text-white text-xs transition-all">
                <Edit2 className="w-3.5 h-3.5" /> Editar
              </motion.button>
            ) : (
              <div className="flex gap-2">
                <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={handleGuardarConsumo}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-green-500/15 hover:bg-green-500/25 border border-green-500/25 text-green-400 text-xs transition-all">
                  <Save className="w-3.5 h-3.5" /> Guardar
                </motion.button>
                <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => setEditandoConsumo(false)}
                  className="p-1.5 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 text-white/40 transition-all">
                  <X className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            )}
          </div>

          {consumoDiarioData ? (
            <div className="p-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Total kWh', field: 'total_kwh', valor: consumoDiarioData.total_kwh?.toFixed(3), unit: 'kWh' },
                  { label: 'Tarifa Bs/kWh', field: 'tarifa_bs', valor: consumoDiarioData.tarifa_bs?.toFixed(2), unit: 'Bs' },
                  { label: 'Tasa BCV', field: 'tasa_dolar', valor: consumoDiarioData.tasa_dolar ? consumoDiarioData.tasa_dolar.toFixed(2) : '—', unit: 'Bs/$' },
                  { label: 'Costo Bs', field: null, valor: consumoDiarioData.costo_bs?.toFixed(2), unit: 'Bs' },
                  { label: 'Costo USD', field: null, valor: consumoDiarioData.costo_usd ? `$${consumoDiarioData.costo_usd.toFixed(2)}` : '—', unit: '' },
                  { label: 'Fase A', field: null, valor: consumoDiarioData.fase_a_kwh?.toFixed(3), unit: 'kWh' },
                  { label: 'Fase B', field: null, valor: consumoDiarioData.fase_b_kwh?.toFixed(3), unit: 'kWh' },
                  { label: 'Mayor equipo', field: 'equipo_mayor_consumo', valor: consumoDiarioData.equipo_mayor_consumo, unit: '' },
                ].map(item => (
                  <div key={item.label} className="p-3 rounded-xl bg-white/4 border border-white/8">
                    <p className="text-xs text-white/35 mb-1">{item.label}</p>
                    {editandoConsumo && item.field ? (
                      <Input
                        type={item.field === 'equipo_mayor_consumo' ? 'text' : 'number'}
                        step="0.001"
                        value={(consumoEdit as any)[item.field] ?? ''}
                        onChange={(e) => setConsumoEdit({
                          ...consumoEdit,
                          [item.field!]: item.field === 'equipo_mayor_consumo'
                            ? e.target.value
                            : parseFloat(e.target.value)
                        })}
                        className="h-7 text-xs bg-white/10 border-white/15 text-white px-2"
                      />
                    ) : (
                      <p className="text-sm font-semibold text-white">
                        {item.valor} <span className="text-xs text-white/35 font-normal">{item.unit}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-white/25 text-sm">Sin datos consolidados para este día</div>
          )}
        </GlassCard>

        {/* ── SECCIÓN 2: Registros encendido/apagado ─────────────── */}
        <GlassCard className="overflow-hidden">
          <div className="p-5 border-b border-white/8">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-green-400" />
              Registros de Encendido / Apagado
            </h2>
            <p className="text-xs text-white/35 mt-0.5">
              {sinRegistros ? 'Sin registros este día' : `${historialDia.registros.length} registro${historialDia.registros.length !== 1 ? 's' : ''}`}
            </p>
          </div>

          {sinRegistros ? (
            <div className="p-10 text-center text-white/25 text-sm">
              No hay registros de encendido/apagado para este día
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/8">
                    {['Inicio', 'Fin', 'Duración', 'Dispositivo', 'Habitación', 'kWh', 'Bs', ''].map(h => (
                      <th key={h} className="py-3 px-4 text-left text-xs font-medium text-white/30 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence>
                    {historialDia.registros.map((registro, i) => (
                      <motion.tr
                        key={registro.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 6 }}
                        transition={{ delay: i * 0.03 }}
                        className="border-b border-white/5 hover:bg-white/4 transition-colors"
                      >
                        <td className="py-3 px-4 text-sm text-white font-mono">{formatHora(registro.hora_inicio)}</td>
                        <td className="py-3 px-4 text-sm text-white/55 font-mono">{formatHora(registro.hora_fin)}</td>
                        <td className="py-3 px-4 text-sm text-white/55 font-mono">{registro.minutos_activo}</td>
                        <td className="py-3 px-4 text-sm text-white">{registro.equipo}</td>
                        <td className="py-3 px-4 text-sm text-white/55">{registro.habitacion}</td>
                        <td className="py-3 px-4 text-sm font-medium text-blue-300">{registro.consumo_kwh.toFixed(3)}</td>
                        <td className="py-3 px-4 text-sm text-white/70">{registro.costo_bs.toFixed(2)}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1">
                            <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                              onClick={() => handleEditarRegistro(registro)}
                              className="p-1.5 rounded-lg hover:bg-white/10 text-white/30 hover:text-white transition-colors">
                              <Edit2 className="w-3.5 h-3.5" />
                            </motion.button>
                            <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                              onClick={() => handleEliminarRegistro(registro.id)}
                              className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/30 hover:text-red-400 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        {/* Dialog edición registro */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="bg-slate-900/95 backdrop-blur-xl border-white/10 text-white">
            <DialogHeader><DialogTitle>Editar Registro</DialogTitle></DialogHeader>
            {registroEditando && (
              <div className="space-y-4 py-4">
                <div>
                  <Label className="text-white/70">Equipo</Label>
                  <Select value={equipoSeleccionado} onValueChange={setEquipoSeleccionado}>
                    <SelectTrigger className="bg-white/10 border-white/15 text-white"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-slate-800/95 backdrop-blur-xl border-white/10">
                      {equiposRegistro.map(eq => (
                        <SelectItem key={eq.id_equipo} value={eq.id_equipo.toString()} className="text-white focus:bg-white/10">
                          {eq.nombre_equipo} · {eq.nombre_habitacion}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-white/70">Consumo (kWh)</Label>
                  <Input type="number" step="0.001"
                    value={registroEditando.consumo_kwh}
                    onChange={(e) => setRegistroEditando({ ...registroEditando, consumo_kwh: parseFloat(e.target.value) })}
                    className="bg-white/10 border-white/15 text-white" />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} className="border-white/15 text-white/70 hover:bg-white/10">Cancelar</Button>
              <Button onClick={handleGuardarRegistro} className="bg-blue-600/80 hover:bg-blue-600 text-white">
                <Save className="w-4 h-4 mr-2" />Guardar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ─── VISTA HISTORIAL GENERAL ─────────────────────────────────
  return (
    <div className="space-y-6 p-6 lg:p-8 pt-20 lg:pt-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <motion.h1 initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
          className="text-2xl font-bold text-white flex items-center gap-3">
          <History className="w-7 h-7 text-blue-400" />
          Historial de Consumo
        </motion.h1>
        <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-3 p-3 rounded-xl bg-white/5 backdrop-blur-sm border border-white/10">
          <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => cambiarMes(-1)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </motion.button>
          <span className="text-white font-medium min-w-[140px] text-center capitalize">
            {fechaActual.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
          </span>
          <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => cambiarMes(1)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors">
            <ChevronRight className="w-5 h-5" />
          </motion.button>
        </motion.div>
      </div>

      {loading && <div className="text-center py-12"><p className="text-white/35">Cargando historial...</p></div>}
      {error && <div className="text-center py-12"><p className="text-red-400/70">{error}</p></div>}

      {!loading && !error && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { titulo: 'Total del Mes', valor: kpisPeriodo.total.toFixed(1), unidad: 'kWh', icono: TrendingUp, gradiente: 'azul' },
              { titulo: 'Promedio Diario', valor: kpisPeriodo.promedio.toFixed(1), unidad: 'kWh/día', icono: Calendar, gradiente: 'azul-claro' },
              { titulo: 'Día Mayor Consumo', valor: kpisPeriodo.maximo.toFixed(1), unidad: 'kWh', icono: TrendingUp, gradiente: 'naranja' },
              { titulo: 'Costo Total', valor: kpisPeriodo.costoTotal.toFixed(2), unidad: 'Bs', icono: History, gradiente: 'rosa' },
            ].map((kpi, i) => (
              <motion.div key={kpi.titulo} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                <KPICard {...kpi} />
              </motion.div>
            ))}
          </div>

          {/* Selector de vista */}
          <div className="flex gap-2">
            {(['semanal', 'mensual'] as VistaHistorial[]).map(v => (
              <motion.button key={v} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => setVista(v)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  vista === v
                    ? 'bg-blue-600/80 backdrop-blur-sm text-white border border-blue-500/30'
                    : 'bg-white/5 backdrop-blur-sm text-white/60 hover:bg-white/10 border border-white/10'
                }`}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </motion.button>
            ))}
          </div>

          {/* Gráfica */}
          <GlassCard className="p-6">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={datosGrafico}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="rgba(255,255,255,0.3)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 12 }} />
                  <YAxis yAxisId="left" stroke="rgba(255,255,255,0.3)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" stroke="rgba(255,255,255,0.3)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 12 }} />
                  <Tooltip contentStyle={{ backgroundColor: 'rgba(10,15,30,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff', backdropFilter: 'blur(12px)' }} />
                  <Line yAxisId="left" type="monotone" dataKey="consumo" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 3, strokeWidth: 0 }} name="kWh" />
                  <Line yAxisId="right" type="monotone" dataKey="costo" stroke="#f43f5e" strokeWidth={2} dot={{ fill: '#f43f5e', r: 3, strokeWidth: 0 }} name="Bs" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          {/* Calendario */}
          <GlassCard className="p-6">
            <h2 className="text-base font-semibold text-white mb-4">Calendario de Consumo</h2>
            <div className="grid grid-cols-7 gap-1.5">
              {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(dia => (
                <div key={dia} className="text-center text-xs text-white/25 py-2 font-medium">{dia}</div>
              ))}
              {Array.from({ length: offsetInicio }, (_, i) => <DiaVacio key={`off-${i}`} />)}
              {diasCalendario.map(({ dia, consumo }) => (
                <DiaCalendario key={dia} dia={dia} consumo={consumo} maxConsumo={maxConsumoMes} onClick={() => handleDiaClick(dia)} />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-white/8">
              {[
                { color: 'bg-white/10', label: 'Sin datos' },
                { color: 'bg-green-500/40', label: 'Bajo' },
                { color: 'bg-yellow-500/40', label: 'Medio' },
                { color: 'bg-red-500/40', label: 'Alto' },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded ${item.color}`} />
                  <span className="text-xs text-white/30">{item.label}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
}