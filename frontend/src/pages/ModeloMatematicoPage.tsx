import { motion } from 'framer-motion';
import { Calculator, BookOpen, Zap, TrendingUp, Activity } from 'lucide-react';

interface FormulaCardProps {
  titulo: string;
  formula: string;
  descripcion: string;
  variables: { simbolo: string; significado: string }[];
  icono: typeof Zap;
  delay?: number;
}

function FormulaCard({ titulo, formula, descripcion, variables, icono: Icono, delay = 0 }: FormulaCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 p-6 hover:border-white/20 transition-colors"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
          <Icono className="w-5 h-5 text-blue-400" />
        </div>
        <h3 className="text-lg font-semibold text-white">{titulo}</h3>
      </div>
      
      <div className="bg-slate-900/50 rounded-xl p-4 mb-4 border border-white/5">
        <code className="text-xl text-blue-300 font-mono">{formula}</code>
      </div>
      
      <p className="text-sm text-white/70 mb-4">{descripcion}</p>
      
      <div className="space-y-2">
        <p className="text-xs text-white/50 uppercase tracking-wider">Variables:</p>
        {variables.map(v => (
          <div key={v.simbolo} className="flex items-center gap-2 text-sm">
            <span className="font-mono text-blue-400">{v.simbolo}</span>
            <span className="text-white/50">=</span>
            <span className="text-white/70">{v.significado}</span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

interface SeccionProps {
  titulo: string;
  descripcion: string;
  children: React.ReactNode;
}

function Seccion({ titulo, descripcion, children }: SeccionProps) {
  return (
    <div className="space-y-4">
      <div className="border-b border-white/10 pb-4">
        <h2 className="text-xl font-bold text-white mb-2">{titulo}</h2>
        <p className="text-white/60">{descripcion}</p>
      </div>
      {children}
    </div>
  );
}

export function ModeloMatematicoPage() {
  const formulasElectricas = [
    {
      titulo: 'Potencia Eléctrica',
      formula: 'P = V × I',
      descripcion: 'Calcula la potencia eléctrica de un dispositivo a partir de su voltaje y corriente.',
      variables: [
        { simbolo: 'P', significado: 'Potencia (Watts)' },
        { simbolo: 'V', significado: 'Voltaje (Voltios)' },
        { simbolo: 'I', significado: 'Corriente (Amperios)' },
      ],
      icono: Zap,
    },
    {
      titulo: 'Energía Consumida',
      formula: 'E = P × t',
      descripcion: 'Calcula la energía consumida por un dispositivo durante un tiempo determinado.',
      variables: [
        { simbolo: 'E', significado: 'Energía (kWh)' },
        { simbolo: 'P', significado: 'Potencia (kW)' },
        { simbolo: 't', significado: 'Tiempo (horas)' },
      ],
      icono: Activity,
    },
    {
      titulo: 'Costo Eléctrico',
      formula: 'C = E × Tarifa',
      descripcion: 'Calcula el costo monetario del consumo eléctrico.',
      variables: [
        { simbolo: 'C', significado: 'Costo (Bolívares)' },
        { simbolo: 'E', significado: 'Energía (kWh)' },
        { simbolo: 'Tarifa', significado: 'Precio por kWh (Bs/kWh)' },
      ],
      icono: TrendingUp,
    },
  ];

  const formulasAnalisis = [
    {
      titulo: 'Balance de Fases',
      formula: 'B = |Fₐ - Fᵦ| / (Fₐ + Fᵦ) × 100',
      descripcion: 'Calcula el porcentaje de desbalance entre las fases eléctricas.',
      variables: [
        { simbolo: 'B', significado: 'Balance (%)' },
        { simbolo: 'Fₐ', significado: 'Consumo Fase A (kWh)' },
        { simbolo: 'Fᵦ', significado: 'Consumo Fase B (kWh)' },
      ],
      icono: Activity,
    },
    {
      titulo: 'Promedio de Consumo',
      formula: 'x̄ = Σxᵢ / n',
      descripcion: 'Calcula el consumo promedio de un conjunto de mediciones.',
      variables: [
        { simbolo: 'x̄', significado: 'Promedio (kWh)' },
        { simbolo: 'xᵢ', significado: 'Consumo individual (kWh)' },
        { simbolo: 'n', significado: 'Número de muestras' },
      ],
      icono: TrendingUp,
    },
    {
      titulo: 'Factor de Carga',
      formula: 'FC = P̄ / Pₘₐₓ',
      descripcion: 'Mide qué tan estable es el consumo eléctrico.',
      variables: [
        { simbolo: 'FC', significado: 'Factor de Carga' },
        { simbolo: 'P̄', significado: 'Potencia promedio (kW)' },
        { simbolo: 'Pₘₐₓ', significado: 'Potencia máxima (kW)' },
      ],
      icono: Zap,
    },
  ];

  const formulasAvanzadas = [
    {
      titulo: 'Clasificación de Consumo (Z-Score)',
      formula: 'Z = (x - μ) / σ',
      descripcion: 'Clasifica el consumo como estable, medio o pico basado en estadística.',
      variables: [
        { simbolo: 'Z', significado: 'Puntuación Z' },
        { simbolo: 'x', significado: 'Valor actual (kWh)' },
        { simbolo: 'μ', significado: 'Promedio (kWh)' },
        { simbolo: 'σ', significado: 'Desviación estándar' },
      ],
      icono: TrendingUp,
    },
    {
      titulo: 'Derivada del Consumo',
      formula: 'dE/dt = (E₂ - E₁) / Δt',
      descripcion: 'Mide la velocidad de cambio del consumo eléctrico.',
      variables: [
        { simbolo: 'dE/dt', significado: 'Tasa de cambio (kWh/h)' },
        { simbolo: 'E₂', significado: 'Consumo actual (kWh)' },
        { simbolo: 'E₁', significado: 'Consumo anterior (kWh)' },
        { simbolo: 'Δt', significado: 'Intervalo de tiempo (h)' },
      ],
      icono: Activity,
    },
  ];

  return (
    <div className="space-y-8 p-6 lg:p-8 pt-20 lg:pt-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
          <Calculator className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Modelo Matemático</h1>
          <p className="text-white/60">Fundamentos matemáticos del sistema ThunderShock</p>
        </div>
      </div>

      {/* Introducción */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-gradient-to-br from-blue-600/10 to-purple-600/10 border border-blue-500/20 p-6"
      >
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white mb-2">Motor de Cálculo</h2>
            <p className="text-white/70 leading-relaxed">
              El sistema ThunderShock utiliza un motor de cálculo implementado en TypeScript 
              para procesar los datos energéticos y generar análisis en tiempo real. Todas las 
              fórmulas están implementadas en el archivo <code className="text-blue-300 bg-blue-500/20 px-2 py-0.5 rounded">src/utils/calculosElectricos.ts</code>.
            </p>
            <p className="text-white/70 leading-relaxed mt-3">
              El motor combina conceptos de <span className="text-blue-400">electricidad y circuitos</span> con 
              <span className="text-purple-400"> cálculo multivariable</span> para realizar análisis energético 
              inteligente en tiempo real.
            </p>
          </div>
        </div>
      </motion.div>

      {/* Fórmulas de Electricidad */}
      <Seccion
        titulo="Fórmulas de Electricidad"
        descripcion="Fórmulas fundamentales para el cálculo de consumo eléctrico"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {formulasElectricas.map((f, i) => (
            <FormulaCard key={f.titulo} {...f} delay={i * 0.1} />
          ))}
        </div>
      </Seccion>

      {/* Fórmulas de Análisis */}
      <Seccion
        titulo="Fórmulas de Análisis"
        descripcion="Fórmulas para el análisis del sistema eléctrico"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {formulasAnalisis.map((f, i) => (
            <FormulaCard key={f.titulo} {...f} delay={i * 0.1} />
          ))}
        </div>
      </Seccion>

      {/* Fórmulas Avanzadas */}
      <Seccion
        titulo="Fórmulas Avanzadas"
        descripcion="Fórmulas para análisis estadístico y detección de patrones"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {formulasAvanzadas.map((f, i) => (
            <FormulaCard key={f.titulo} {...f} delay={i * 0.1} />
          ))}
        </div>
      </Seccion>

      {/* Implementación */}
      <Seccion
        titulo="Implementación en TypeScript"
        descripcion="Ejemplo de implementación del motor de cálculo"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-slate-900/80 border border-white/10 overflow-hidden"
        >
          <div className="p-4 bg-white/5 border-b border-white/10 flex items-center justify-between">
            <span className="text-sm text-white/60">calculosElectricos.ts</span>
            <span className="text-xs text-white/40">TypeScript</span>
          </div>
          <pre className="p-6 text-sm font-mono text-white/80 overflow-x-auto">
            <code>{`// Ejemplo de implementación del motor de cálculo

export function calcularPotencia(voltaje: number, corriente: number): number {
  return voltaje * corriente;
}

export function calcularEnergia(
  potenciaW: number, 
  horas: number
): number {
  return (potenciaW * horas) / 1000; // kWh
}

export function calcularBalanceFases(
  faseA: number, 
  faseB: number
): number {
  const diferencia = Math.abs(faseA - faseB);
  const total = faseA + faseB;
  return (diferencia / total) * 100;
}

export function clasificarConsumo(
  valor: number,
  promedio: number,
  desviacion: number
): 'estable' | 'medio' | 'pico' {
  const z = (valor - promedio) / desviacion;
  if (z > 2) return 'pico';
  if (z > 1) return 'medio';
  return 'estable';
}`}</code>
          </pre>
        </motion.div>
      </Seccion>

      {/* Áreas Académicas */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-white/5 border border-white/10 p-6"
      >
        <h3 className="text-lg font-semibold text-white mb-4">Áreas Académicas Involucradas</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <Zap className="w-6 h-6 text-blue-400 mb-2" />
            <h4 className="text-white font-medium mb-1">Electricidad</h4>
            <p className="text-sm text-white/60">Circuitos eléctricos, potencia, energía</p>
          </div>
          <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20">
            <Calculator className="w-6 h-6 text-purple-400 mb-2" />
            <h4 className="text-white font-medium mb-1">Cálculo Multivariable</h4>
            <p className="text-sm text-white/60">Derivadas, gradientes, optimización</p>
          </div>
          <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20">
            <TrendingUp className="w-6 h-6 text-green-400 mb-2" />
            <h4 className="text-white font-medium mb-1">Estadística</h4>
            <p className="text-sm text-white/60">Análisis de datos, promedios, desviación</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
