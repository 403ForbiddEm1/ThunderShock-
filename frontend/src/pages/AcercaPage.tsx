import { motion } from 'framer-motion';
import { 
  Zap, 
  Code2, 
  Server, 
  Database, 
  Cpu, 
  BarChart3,
  Home,
  LayoutGrid,
  History,
  Calculator,
  CheckCircle2
} from 'lucide-react';

interface CardProps {
  titulo: string;
  children: React.ReactNode;
  icono?: typeof Zap;
  delay?: number;
}

function Card({ titulo, children, icono: Icono, delay = 0 }: CardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 p-6 hover:border-white/20 transition-colors"
    >
      {Icono && (
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
            <Icono className="w-5 h-5 text-blue-400" />
          </div>
          <h2 className="text-xl font-bold text-white">{titulo}</h2>
        </div>
      )}
      {!Icono && <h2 className="text-xl font-bold text-white mb-4">{titulo}</h2>}
      {children}
    </motion.div>
  );
}

interface TechBadgeProps {
  nombre: string;
  color?: string;
}

function TechBadge({ nombre, color = 'blue' }: TechBadgeProps) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    green: 'bg-green-500/20 text-green-400 border-green-500/30',
    orange: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    purple: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    pink: 'bg-pink-500/20 text-pink-400 border-pink-500/30',
  };

  return (
    <span className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${colors[color]}`}>
      {nombre}
    </span>
  );
}

interface ModuloProps {
  titulo: string;
  descripcion: string;
  funciones: string[];
  icono: typeof Home;
}

function ModuloCard({ titulo, descripcion, funciones, icono: Icono }: ModuloProps) {
  return (
    <div className="p-4 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-colors">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
          <Icono className="w-4 h-4 text-blue-400" />
        </div>
        <h3 className="text-lg font-semibold text-white">{titulo}</h3>
      </div>
      <p className="text-sm text-white/60 mb-3">{descripcion}</p>
      <ul className="space-y-1">
        {funciones.map((f, i) => (
          <li key={i} className="flex items-center gap-2 text-sm text-white/70">
            <CheckCircle2 className="w-3 h-3 text-green-400 flex-shrink-0" />
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AcercaPage() {
  const modulos: ModuloProps[] = [
    {
      titulo: 'Home',
      descripcion: 'El centro operativo del sistema',
      funciones: [
        'Visualización del estado eléctrico actual',
        'Control de dispositivos eléctricos',
        'KPIs energéticos en tiempo real',
        'Gráfica de consumo de 24 horas',
      ],
      icono: Home,
    },
    {
      titulo: 'Esquema',
      descripcion: 'Mapa de consumo por habitación',
      funciones: [
        'Visualizar consumo por habitación',
        'Detectar zonas con alto consumo',
        'Identificar áreas críticas',
        'Navegación rápida entre módulos',
      ],
      icono: LayoutGrid,
    },
    {
      titulo: 'Cuadro de Cargas',
      descripcion: 'Distribución eléctrica completa',
      funciones: [
        'Lista de dispositivos eléctricos',
        'Potencia de cada dispositivo',
        'Balance de fases',
        'Administración de equipos',
      ],
      icono: Zap,
    },
    {
      titulo: 'Historial',
      descripcion: 'Análisis temporal del consumo',
      funciones: [
        'Visualizar consumo por día/semana/mes',
        'Editar registros históricos',
        'Calendario de consumo',
        'Administración de datos',
      ],
      icono: History,
    },
    {
      titulo: 'Modelo Matemático',
      descripcion: 'Fundamentos del sistema',
      funciones: [
        'Fórmulas eléctricas',
        'Cálculos energéticos',
        'Métodos de análisis',
        'Documentación técnica',
      ],
      icono: Calculator,
    },
  ];

  return (
    <div className="space-y-8 p-6 lg:p-8 pt-20 lg:pt-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center py-8"
      >
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-yellow-400 via-orange-500 to-red-500 flex items-center justify-center mx-auto mb-6 shadow-lg shadow-orange-500/30">
          <Zap className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">ThunderShock</h1>
        <p className="text-xl text-white/70">Sistema Administrativo y de Monitoreo Eléctrico Residencial</p>
      </motion.div>

      {/* Información del Sistema */}
      <Card titulo="Información del Sistema" icono={Zap} delay={0.1}>
        <p className="text-white/70 leading-relaxed mb-4">
          ThunderShock es una plataforma de monitoreo energético diseñada para visualizar, 
          analizar y administrar el consumo eléctrico de una vivienda de forma interactiva.
        </p>
        <p className="text-white/70 leading-relaxed mb-6">
          El sistema permite observar el comportamiento del consumo eléctrico dentro de un hogar 
          utilizando visualizaciones gráficas, análisis energéticos y herramientas administrativas. 
          La plataforma integra monitoreo en tiempo real, análisis histórico y simulación del 
          comportamiento energético de los dispositivos eléctricos.
        </p>
        
        <h3 className="text-white font-semibold mb-3">Capacidades principales:</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {[
            'Monitoreo del consumo eléctrico',
            'Visualización del estado de los dispositivos',
            'Análisis del consumo energético por habitación',
            'Visualización de datos históricos',
            'Administración de registros eléctricos',
            'Análisis de eficiencia energética',
          ].map((cap, i) => (
            <div key={i} className="flex items-center gap-2 text-white/70">
              <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
              {cap}
            </div>
          ))}
        </div>
      </Card>

      {/* Arquitectura */}
      <Card titulo="Arquitectura Tecnológica" icono={Code2} delay={0.2}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Frontend */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-3">
              <Code2 className="w-5 h-5 text-blue-400" />
              <h3 className="text-white font-semibold">Frontend</h3>
            </div>
            <p className="text-sm text-white/60 mb-3">
              Interfaces interactivas y altamente dinámicas
            </p>
            <div className="flex flex-wrap gap-2">
              <TechBadge nombre="React" color="blue" />
              <TechBadge nombre="TypeScript" color="blue" />
              <TechBadge nombre="TailwindCSS" color="blue" />
            </div>
          </div>

          {/* Backend */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-3">
              <Server className="w-5 h-5 text-green-400" />
              <h3 className="text-white font-semibold">Backend</h3>
            </div>
            <p className="text-sm text-white/60 mb-3">
              API REST para comunicación con la base de datos
            </p>
            <div className="flex flex-wrap gap-2">
              <TechBadge nombre="Node.js" color="green" />
              <TechBadge nombre="Express" color="green" />
            </div>
          </div>

          {/* Base de Datos */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-3">
              <Database className="w-5 h-5 text-orange-400" />
              <h3 className="text-white font-semibold">Base de Datos</h3>
            </div>
            <p className="text-sm text-white/60 mb-3">
              Almacenamiento relacional de información energética
            </p>
            <div className="flex flex-wrap gap-2">
              <TechBadge nombre="MySQL" color="orange" />
            </div>
          </div>
        </div>
      </Card>

      {/* Componentes */}
      <Card titulo="Componentes del Sistema" icono={Cpu} delay={0.3}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modulos.map((m) => (
            <ModuloCard key={m.titulo} {...m} />
          ))}
        </div>
      </Card>

      {/* Motor de Cálculo */}
      <Card titulo="Motor de Cálculo" icono={BarChart3} delay={0.4}>
        <p className="text-white/70 leading-relaxed mb-4">
          El sistema utiliza un motor de cálculo implementado en TypeScript para procesar 
          los datos energéticos y generar análisis en tiempo real.
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <h3 className="text-white font-semibold mb-2">Cálculos Realizados</h3>
            <ul className="space-y-1 text-sm text-white/70">
              <li>• Potencia eléctrica</li>
              <li>• Consumo energético</li>
              <li>• Costo energético</li>
              <li>• Balance de fases</li>
              <li>• Análisis de cargas</li>
            </ul>
          </div>
          <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20">
            <h3 className="text-white font-semibold mb-2">Datos Utilizados</h3>
            <ul className="space-y-1 text-sm text-white/70">
              <li>• Registros de consumo</li>
              <li>• Estado de dispositivos</li>
              <li>• Potencia nominal</li>
              <li>• Tiempo de uso</li>
              <li>• Tarifas eléctricas</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Objetivo Académico */}
      <Card titulo="Objetivo Académico" icono={Code2} delay={0.5}>
        <p className="text-white/70 leading-relaxed mb-4">
          ThunderShock fue desarrollado como un proyecto académico con el objetivo de integrar 
          conocimientos de electricidad, programación y análisis matemático dentro de una 
          plataforma interactiva de monitoreo energético.
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-center">
            <Zap className="w-8 h-8 text-blue-400 mx-auto mb-2" />
            <h4 className="text-white font-medium">Electricidad</h4>
            <p className="text-sm text-white/60">Circuitos eléctricos</p>
          </div>
          <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 text-center">
            <Calculator className="w-8 h-8 text-purple-400 mx-auto mb-2" />
            <h4 className="text-white font-medium">Cálculo</h4>
            <p className="text-sm text-white/60">Multivariable</p>
          </div>
          <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-center">
            <Database className="w-8 h-8 text-green-400 mx-auto mb-2" />
            <h4 className="text-white font-medium">Bases de Datos</h4>
            <p className="text-sm text-white/60">MySQL</p>
          </div>
        </div>
      </Card>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="text-center py-6 border-t border-white/10"
      >
        <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-white/50">
          <span>Versión: 1.0</span>
          <span>•</span>
          <span>React + TypeScript</span>
          <span>•</span>
          <span>Node.js</span>
          <span>•</span>
          <span>MySQL</span>
        </div>
        <p className="text-white/40 text-sm mt-2">
          ThunderShock © Sistema de Monitoreo Eléctrico
        </p>
      </motion.div>
    </div>
  );
}
