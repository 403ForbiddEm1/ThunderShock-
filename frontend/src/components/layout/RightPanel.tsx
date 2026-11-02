import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { 
  AlertTriangle, TrendingUp, Lightbulb, Zap, Clock,
  Activity, Battery, DollarSign, Wind, LayoutGrid,
  History, Calculator, ThermometerSun
} from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { getDashboard, getEsquema, getCuadroCargas, getHistorial } from '@/services/api';
import type { Pagina } from '@/types';

interface RightPanelProps {
  pagina: Pagina;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#6b7280'];

export function RightPanel({ pagina }: RightPanelProps) {
  const { tema } = useTheme();
  const [fechaHora, setFechaHora] = useState(new Date());
  const [datos, setDatos] = useState<any>(null);
  const [cargando, setCargando] = useState(false);

  const isClaro = tema === 'claro';
  const textColor = isClaro ? 'text-slate-800' : 'text-white';
  const textMuted = isClaro ? 'text-slate-500' : 'text-white/55';
  const borderColor = isClaro ? 'border-slate-200' : 'border-white/8';
  const cardBg = isClaro ? 'bg-white/80' : 'bg-white/5';
  const tooltipBg = isClaro ? 'rgba(255,255,255,0.95)' : 'rgba(10,15,30,0.95)';
  const tooltipColor = isClaro ? '#1e293b' : '#fff';

  // Reloj
  useEffect(() => {
    const timer = setInterval(() => setFechaHora(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Cargar datos según la página activa
  const cargarDatos = useCallback(async () => {
    setCargando(true);
    try {
      switch (pagina) {
        case 'home':
          setDatos(await getDashboard());
          break;
        case 'esquema':
          setDatos(await getEsquema());
          break;
        case 'cuadro-cargas':
          setDatos(await getCuadroCargas());
          break;
        case 'historial': {
          const mes = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
          setDatos(await getHistorial(mes));
          break;
        }
        default:
          setDatos(null);
      }
    } catch (err) {
      console.error('RightPanel error:', err);
    } finally {
      setCargando(false);
    }
  }, [pagina]);

  useEffect(() => {
    cargarDatos();
    const intervalo = setInterval(cargarDatos, 30000);
    return () => clearInterval(intervalo);
  }, [cargarDatos]);

  // ─── Helpers ────────────────────────────────────────────────
  function estadoColor(estado: string) {
    if (estado === 'NORMAL') return { badge: 'bg-green-500/20 text-green-400', dot: 'bg-green-400' };
    if (estado === 'MEDIO') return { badge: 'bg-yellow-500/20 text-yellow-400', dot: 'bg-yellow-400' };
    return { badge: 'bg-red-500/20 text-red-400', dot: 'bg-red-400' };
  }

  // ─── Contenido por página ────────────────────────────────────
  const renderContenido = () => {
    if (cargando && !datos) {
      return (
        <div className="flex items-center justify-center py-12">
          <p className={`text-xs ${textMuted}`}>Cargando...</p>
        </div>
      );
    }

    switch (pagina) {

      // ── HOME ──────────────────────────────────────────────────
      case 'home': {
        if (!datos) return null;
        const d = datos as any;
        const ec = estadoColor(d.estado_sistema);
        return (
          <>
            {/* Estado del sistema */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Estado del Sistema</h3>
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${ec.badge}`}>
                <span className={`w-2 h-2 rounded-full animate-pulse ${ec.dot}`} />
                {d.estado_sistema}
              </div>
              <p className={`mt-2 text-xs ${textMuted}`}>
                {d.estado_sistema === 'NORMAL' ? 'Sistema operando normalmente' :
                 d.estado_sistema === 'MEDIO' ? 'Consumo moderado detectado. Considere reducir carga.' :
                 'Consumo crítico detectado. Considere reducir carga.'}
              </p>
            </div>

            {/* Balance de fases */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Balance de Fases</h3>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className={`text-sm ${textMuted}`}>Fase A</span>
                  <span className={`text-sm font-semibold ${textColor}`}>{Math.round(d.balance_fases.fase_a_kw * 1000)} W</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className={`text-sm ${textMuted}`}>Fase B</span>
                  <span className={`text-sm font-semibold ${textColor}`}>{Math.round(d.balance_fases.fase_b_kw * 1000)} W</span>
                </div>
                <div className={`pt-2 border-t ${borderColor} flex justify-between items-center`}>
                  <span className={`text-sm ${textMuted}`}>Desbalance</span>
                  <span className={`text-sm font-semibold ${d.balance_fases.desbalance > 40 ? 'text-red-400' : 'text-green-400'}`}>
                    {d.balance_fases.desbalance.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Estadísticas del día */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Estadísticas del Día</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-blue-500/15 flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <div>
                    <p className={`text-xs ${textMuted}`}>Hora pico</p>
                    <p className={`text-sm font-semibold ${textColor}`}>{d.hora_pico}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-yellow-500/15 flex items-center justify-center flex-shrink-0">
                    <Zap className="w-3.5 h-3.5 text-yellow-400" />
                  </div>
                  <div>
                    <p className={`text-xs ${textMuted}`}>Mayor consumo</p>
                    <p className={`text-sm font-semibold ${textColor} truncate max-w-[140px]`}>
                      {d.recomendaciones?.[0]?.mensaje?.split(' ')[0] || d.fase_dominante === 'A' ? 'Fase A dominante' : 'Fase B dominante'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-purple-500/15 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <div>
                    <p className={`text-xs ${textMuted}`}>Fase dominante</p>
                    <p className={`text-sm font-semibold ${textColor}`}>Fase {d.fase_dominante}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* KPIs rápidos */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { icon: Activity, color: 'blue', label: 'Potencia', valor: `${d.potencia_activa_kw.toFixed(2)} kW` },
                { icon: Battery, color: 'green', label: 'Consumo', valor: `${d.consumo_diario_kwh.toFixed(1)} kWh` },
                { icon: DollarSign, color: 'yellow', label: 'Costo', valor: `${d.consumo_diario_bs.toFixed(0)} Bs` },
                { icon: Wind, color: 'purple', label: 'Equipos ON', valor: d.cargas_activas },
              ].map(({ icon: Icon, color, label, valor }) => (
                <div key={label} className={`p-3 rounded-xl bg-${color}-500/10 border border-${color}-500/20`}>
                  <Icon className={`w-4 h-4 text-${color}-400 mb-1`} />
                  <p className={`text-xs ${textMuted}`}>{label}</p>
                  <p className={`text-base font-bold ${textColor} leading-tight`}>{valor}</p>
                </div>
              ))}
            </div>

            {/* Distribución */}
            {d.distribucion_categorias?.length > 0 && (
              <PieSection data={d.distribucion_categorias} textMuted={textMuted} textColor={textColor} cardBg={cardBg} borderColor={borderColor} tooltipBg={tooltipBg} tooltipColor={tooltipColor} />
            )}

            {/* Recomendación */}
            {d.recomendaciones?.[0] && (
              <RecomendacionCard mensaje={d.recomendaciones[0].mensaje} textMuted={textMuted} />
            )}
          </>
        );
      }

      // ── ESQUEMA ───────────────────────────────────────────────
      case 'esquema': {
        if (!datos) return null;
        const d = datos as any;
        return (
          <>
            {/* Consumo total actual */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-500/15 to-cyan-500/10 border border-blue-500/20">
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-2`}>Consumo Total Actual</h3>
              <p className={`text-3xl font-bold ${textColor}`}>{d.resumen?.consumo_total_kw?.toFixed(2)} <span className="text-lg font-normal text-white/40">kW</span></p>
            </div>

            {/* Mayor consumo */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Mayor Consumo Detectado</h3>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center flex-shrink-0">
                  <ThermometerSun className="w-5 h-5 text-orange-400" />
                </div>
                <div>
                  <p className={`text-sm font-semibold ${textColor}`}>{d.resumen?.zona_mayor_consumo}</p>
                  <p className={`text-xs ${textMuted}`}>{d.resumen?.zona_mayor_consumo_kw?.toFixed(2)} kW</p>
                </div>
              </div>
            </div>

            {/* Consumo por habitación */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Consumo por Habitación</h3>
              <div className="space-y-2">
                {(d.habitaciones || [])
                  .filter((h: any) => h.consumo_kw > 0)
                  .sort((a: any, b: any) => b.consumo_kw - a.consumo_kw)
                  .map((h: any) => {
                    const pct = d.resumen?.consumo_total_kw > 0
                      ? (h.consumo_kw / d.resumen.consumo_total_kw) * 100
                      : 0;
                    return (
                      <div key={h.id}>
                        <div className="flex justify-between items-center mb-1">
                          <span className={`text-xs ${textMuted}`}>{h.nombre}</span>
                          <span className={`text-xs font-medium ${textColor}`}>{h.consumo_kw.toFixed(2)} kW</span>
                        </div>
                        <div className="w-full bg-white/8 rounded-full h-1.5">
                          <div className="bg-blue-400 h-1.5 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                {(d.habitaciones || []).every((h: any) => h.consumo_kw === 0) && (
                  <p className={`text-xs ${textMuted}`}>Sin consumo activo</p>
                )}
              </div>
            </div>

            {/* Distribución */}
            {d.resumen?.distribucion?.length > 0 && (
              <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
                <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Distribución por Zona</h3>
                <div className="space-y-1.5">
                  {d.resumen.distribucion.map((item: any, idx: number) => (
                    <div key={item.nombre} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                        <span className={textMuted}>{item.nombre}</span>
                      </div>
                      <span className={`font-medium ${textColor}`}>{item.porcentaje}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        );
      }

      // ── CUADRO DE CARGAS ──────────────────────────────────────
      case 'cuadro-cargas': {
        if (!datos) return null;
        const d = datos as any;
        const t = d.totales || {};
        const desbalance = t.desbalance_porcentaje || 0;
        return (
          <>
            {/* Detalle por fase */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Detalle por Fase</h3>
              <div className="space-y-3">
                <div>
                  <p className={`text-xs ${textMuted} mb-0.5`}>FASE A</p>
                  <p className={`text-xl font-bold ${textColor}`}>{(t.fase_a_w || 0).toLocaleString()} <span className="text-sm font-normal text-white/40">W</span></p>
                  <p className={`text-xs ${textMuted}`}>{(t.fase_a_a || 0).toFixed(2)} A</p>
                </div>
                <div className={`pt-2 border-t ${borderColor}`}>
                  <p className={`text-xs ${textMuted} mb-0.5`}>FASE B</p>
                  <p className={`text-xl font-bold ${textColor}`}>{(t.fase_b_w || 0).toLocaleString()} <span className="text-sm font-normal text-white/40">W</span></p>
                  <p className={`text-xs ${textMuted}`}>{(t.fase_b_a || 0).toFixed(2)} A</p>
                </div>
              </div>
            </div>

            {/* Potencia total */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/15 border border-blue-500/20">
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-2`}>Potencia Total Casa</h3>
              <p className={`text-3xl font-bold ${textColor}`}>{(t.potencia_total_w || 0).toLocaleString()} <span className="text-lg font-normal text-white/40">W</span></p>
            </div>

            {/* Desbalance */}
            <div className={`p-4 rounded-2xl border ${desbalance > 40 ? 'bg-red-500/10 border-red-500/20' : 'bg-green-500/10 border-green-500/20'}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-2`}>Desbalance</h3>
              <p className={`text-2xl font-bold ${desbalance > 40 ? 'text-red-400' : 'text-green-400'}`}>
                {desbalance.toFixed(1)}%
              </p>
              <p className={`text-xs ${textMuted} mt-1`}>{desbalance > 40 ? '⚠️ Crítico' : '✓ Balanceado'}</p>
            </div>

            {/* Equipos por fase */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Equipos por Fase</h3>
              <div className="space-y-2">
                {['Fase a', 'Fase b', 'Fase a+b'].map(fase => {
                  const count = (d.habitaciones || []).reduce((total: number, hab: any) =>
                    total + (hab.equipos || []).filter((e: any) => e.fase === fase.replace('Fase ', '').toUpperCase()).length, 0);
                  return (
                    <div key={fase} className="flex justify-between items-center">
                      <span className={`text-sm ${textMuted}`}>{fase}</span>
                      <span className={`text-sm font-semibold ${textColor}`}>{count} equipos</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recomendación */}
            {desbalance > 20 && (
              <RecomendacionCard
                mensaje={`Desbalance del ${desbalance.toFixed(1)}% detectado. Redistribuye cargas entre Fase A y Fase B para equilibrar el sistema.`}
                textMuted={textMuted}
              />
            )}
          </>
        );
      }

      // ── HISTORIAL ─────────────────────────────────────────────
      case 'historial': {
        if (!datos) return null;
        const d = datos as any;
        const diasConDatos = (d.dias || []).filter((dia: any) => dia.kwh > 0);
        const diaMaximo = diasConDatos.reduce((max: any, dia: any) => dia.kwh > (max?.kwh || 0) ? dia : max, null);
        const mesActual = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
        return (
          <>
            {/* Estadísticas del mes */}
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Resumen del Mes</h3>
              <p className={`text-xs ${textMuted} mb-3 capitalize`}>{mesActual}</p>
              <div className="space-y-2.5">
                {[
                  { label: 'Consumo total', valor: `${d.total_kwh?.toFixed(1)} kWh` },
                  { label: 'Costo total', valor: `${d.total_costo?.toFixed(2)} Bs` },
                  { label: 'Promedio diario', valor: `${d.promedio_diario?.toFixed(1)} kWh/día` },
                  { label: 'Días con datos', valor: diasConDatos.length },
                ].map(item => (
                  <div key={item.label} className="flex justify-between items-center">
                    <span className={`text-sm ${textMuted}`}>{item.label}</span>
                    <span className={`text-sm font-semibold ${textColor}`}>{item.valor}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Día mayor consumo */}
            {diaMaximo && (
              <div className="p-4 rounded-2xl bg-orange-500/10 border border-orange-500/20">
                <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-2`}>Día Mayor Consumo</h3>
                <p className={`text-2xl font-bold text-orange-300`}>Día {diaMaximo.dia}</p>
                <p className={`text-sm ${textMuted} mt-1`}>{diaMaximo.kwh.toFixed(2)} kWh — {diaMaximo.costo.toFixed(2)} Bs</p>
              </div>
            )}

            {/* Semanas */}
            {d.semanas?.length > 0 && (
              <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
                <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Promedio por Semana</h3>
                <div className="space-y-2">
                  {d.semanas.map((s: any) => (
                    <div key={s.semana} className="flex justify-between items-center">
                      <span className={`text-xs ${textMuted}`}>{s.semana}</span>
                      <span className={`text-xs font-semibold ${textColor}`}>{s.promedio} kWh/día</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recomendación */}
            <RecomendacionCard
              mensaje="Revisa los días con mayor consumo para identificar patrones y optimizar el uso de equipos de alto consumo."
              textMuted={textMuted}
            />
          </>
        );
      }

      // ── MODELO MATEMÁTICO ─────────────────────────────────────
      case 'modelo-matematico':
        return (
          <>
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Fórmulas Principales</h3>
              <div className="space-y-3">
                {[
                  { formula: 'P = V × I', desc: 'Potencia eléctrica', color: 'blue' },
                  { formula: 'E = P × t', desc: 'Energía consumida (kWh)', color: 'green' },
                  { formula: 'ΔF = |FA - FB| / (FA + FB)', desc: 'Balance de fases', color: 'purple' },
                  { formula: 'C = E × tarifa', desc: 'Costo en bolívares', color: 'yellow' },
                ].map(({ formula, desc, color }) => (
                  <div key={formula} className={`p-3 rounded-xl bg-${color}-500/10 border border-${color}-500/20`}>
                    <p className={`text-xs text-${color}-400 font-mono font-medium`}>{formula}</p>
                    <p className={`text-xs ${textMuted} mt-0.5`}>{desc}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Motor de Cálculo</h3>
              <div className={`p-3 rounded-xl ${isClaro ? 'bg-slate-100' : 'bg-slate-800/50'} border ${borderColor}`}>
                <p className={`text-xs ${textMuted} font-mono`}>backend/src/utils/</p>
                <p className={`text-sm ${textColor} font-mono font-medium`}>calculosElectricos.ts</p>
              </div>
            </div>
          </>
        );

      // ── ACERCA ────────────────────────────────────────────────
      case 'acerca':
        return (
          <>
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Versión</h3>
              <p className={`text-3xl font-bold ${textColor}`}>v1.0.0</p>
              <p className={`text-xs ${textMuted} mt-1`}>ThunderShock</p>
            </div>
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Tecnologías</h3>
              <div className="flex flex-wrap gap-2">
                {['React', 'TypeScript', 'Tailwind', 'Node.js', 'MySQL', 'Express'].map(tech => (
                  <span key={tech} className="px-2 py-1 rounded-lg bg-blue-500/15 text-blue-300 text-xs border border-blue-500/20">
                    {tech}
                  </span>
                ))}
              </div>
            </div>
            <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
              <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-2`}>Información</h3>
              <p className={`text-sm ${textMuted}`}>Sistema de monitoreo eléctrico residencial</p>
              <p className={`text-xs ${textMuted} mt-1`}>Proyecto académico</p>
            </div>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <aside className={`hidden xl:block fixed right-0 top-0 bottom-0 w-80 backdrop-blur-xl border-l z-40 overflow-y-auto ${
      isClaro ? 'bg-white/90 border-slate-200' : 'bg-slate-900/75 border-white/8'
    }`}>
      <div className="p-5 space-y-4">

        {/* Fecha y hora */}
        <div className={`text-center pb-4 border-b ${borderColor}`}>
          <p className={`text-3xl font-bold tabular-nums ${textColor}`}>
            {fechaHora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
          </p>
          <p className={`text-sm ${textMuted} capitalize mt-0.5`}>
            {fechaHora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>

        {/* Indicador de página */}
        <div className={`flex items-center gap-2 ${textMuted} pb-1`}>
          {pagina === 'home' && <LayoutGrid className="w-3.5 h-3.5" />}
          {pagina === 'esquema' && <LayoutGrid className="w-3.5 h-3.5" />}
          {pagina === 'cuadro-cargas' && <Zap className="w-3.5 h-3.5" />}
          {pagina === 'historial' && <History className="w-3.5 h-3.5" />}
          {pagina === 'modelo-matematico' && <Calculator className="w-3.5 h-3.5" />}
          {pagina === 'acerca' && <Activity className="w-3.5 h-3.5" />}
          <span className="text-xs uppercase tracking-widest font-medium">
            {pagina === 'home' && 'Home'}
            {pagina === 'esquema' && 'Esquema'}
            {pagina === 'cuadro-cargas' && 'Cuadro de Cargas'}
            {pagina === 'historial' && 'Historial'}
            {pagina === 'modelo-matematico' && 'Modelo Matemático'}
            {pagina === 'acerca' && 'Acerca del Sistema'}
          </span>
        </div>

        {/* Contenido con animación de cambio de página */}
        <AnimatePresence mode="wait">
          <motion.div
            key={pagina}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="space-y-4"
          >
            {renderContenido()}
          </motion.div>
        </AnimatePresence>

      </div>
    </aside>
  );
}

// ─── Componentes reutilizables ───────────────────────────────────

function PieSection({ data, textMuted, textColor, cardBg, borderColor, tooltipBg, tooltipColor }: any) {
  return (
    <div className={`p-4 rounded-2xl ${cardBg} border ${borderColor}`}>
      <h3 className={`text-xs font-medium ${textMuted} uppercase tracking-wider mb-3`}>Distribución de Consumo</h3>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={38} outerRadius={65} paddingAngle={2} dataKey="porcentaje">
              {data.map((_: any, index: number) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: tooltipBg, border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: tooltipColor, backdropFilter: 'blur(12px)' }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 space-y-1">
        {data.map((cat: any, idx: number) => (
          <div key={cat.categoria} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
              <span className={`${textMuted} truncate max-w-[120px]`}>{cat.categoria}</span>
            </div>
            <span className={`font-medium ${textColor}`}>{cat.porcentaje}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecomendacionCard({ mensaje, textMuted }: { mensaje: string; textMuted: string }) {
  return (
    <div className="p-4 rounded-2xl bg-blue-500/8 border border-blue-500/20">
      <div className="flex items-start gap-3">
        <div className="w-7 h-7 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
          <Lightbulb className="w-4 h-4 text-blue-400" />
        </div>
        <div>
          <p className="text-xs font-semibold text-blue-300 mb-1">Recomendación del Sistema</p>
          <p className={`text-xs ${textMuted} leading-relaxed`}>{mensaje}</p>
        </div>
      </div>
    </div>
  );
}