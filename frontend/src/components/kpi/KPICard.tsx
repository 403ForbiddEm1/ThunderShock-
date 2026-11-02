import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

interface KPICardProps {
  titulo: string;
  valor: string | number;
  unidad?: string;
  icono: LucideIcon;
  gradiente: string;
  delay?: number;
}

const gradientes = {
  azul: 'from-blue-600 to-blue-400',
  verde: 'from-green-600 to-green-400',
  naranja: 'from-orange-600 to-orange-400',
  violeta: 'from-violet-600 to-violet-400',
  cian: 'from-cyan-600 to-cyan-400',
  rosa: 'from-pink-600 to-pink-400',
  morado: 'from-purple-600 to-purple-400',
  rojo: 'from-red-600 to-red-400',
  'azul-claro': 'from-sky-500 to-blue-400',
};

export function KPICard({ titulo, valor, unidad, icono: Icono, gradiente, delay = 0 }: KPICardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${gradientes[gradiente as keyof typeof gradientes] || gradiente} p-5 shadow-lg kpi-card`}
    >
      {/* Efecto de brillo */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent pointer-events-none" />
      
      <div className="relative z-10">
        <p className="text-xs font-medium text-white/80 uppercase tracking-wider mb-2">
          {titulo}
        </p>
        <div className="flex items-end justify-between">
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold text-white">{valor}</span>
            {unidad && (
              <span className="text-sm font-medium text-white/70">{unidad}</span>
            )}
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
            <Icono className="w-5 h-5 text-white" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
