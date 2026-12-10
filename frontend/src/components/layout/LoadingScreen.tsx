import { useState } from 'react';
import { motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';

interface LoadingScreenProps {
  mode?: 'fullscreen' | 'inline';
  message?: string;
  submessage?: string;
}

export function LoadingScreen({
  mode = 'fullscreen',
  message = 'Sincronizando telemetría eléctrica...',
  submessage = 'PostgreSQL · Prisma · Seguridad Activa',
}: LoadingScreenProps) {
  const { tema } = useTheme();
  const [logoError, setLogoError] = useState(false);
  const isClaro = tema === 'claro';
  const logoSrc = isClaro ? '/LogoN.png' : '/LogoB.png';

  if (mode === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center min-h-[60vh] p-8 select-none"
      >
        <div className="relative w-24 h-24 flex items-center justify-center mb-5">
          {/* Anillo exterior punteado */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
            className={`absolute inset-0 rounded-full border-2 border-dashed ${
              isClaro ? 'border-blue-500/35' : 'border-cyan-400/30'
            }`}
          />
          {/* Arco eléctrico rápido */}
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-2 rounded-full border-2 border-transparent border-t-blue-500 border-r-cyan-400"
          />
          {/* Núcleo pulsante */}
          <motion.div
            animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.75, 1, 0.75] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600/25 to-cyan-500/20 border border-blue-400/30 flex items-center justify-center shadow-lg shadow-blue-500/20"
          >
            <Zap className="w-6 h-6 text-cyan-400" />
          </motion.div>
        </div>

        <p
          className={`text-sm font-semibold tracking-wide ${
            isClaro ? 'text-slate-700' : 'text-white/90'
          }`}
        >
          {message}
        </p>
        <div className="mt-3 w-44 h-1.5 rounded-full overflow-hidden bg-blue-500/15">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '200%' }}
            transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
            className="w-1/2 h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-blue-500"
          />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none ${
        isClaro
          ? 'bg-gradient-to-br from-slate-50 via-sky-50 to-blue-100 text-slate-900'
          : 'bg-[#020617] text-white'
      }`}
    >
      {/* Halos atmosféricos de fondo */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{
            scale: [1, 1.18, 1],
            opacity: isClaro ? [0.25, 0.4, 0.25] : [0.18, 0.32, 0.18],
          }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[28rem] h-[28rem] rounded-full bg-blue-600/30 blur-[110px]"
        />
        <motion.div
          animate={{
            scale: [1.1, 0.95, 1.1],
            opacity: isClaro ? [0.2, 0.35, 0.2] : [0.12, 0.24, 0.12],
          }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full bg-cyan-400/25 blur-[80px]"
        />
        {/* Rejilla técnica sutil */}
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #38bdf8 1px, transparent 1px), linear-gradient(to bottom, #38bdf8 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      {/* Contenedor central */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        {/* Reactor / Anillos orbitales eléctricos */}
        <div className="relative w-40 h-40 flex items-center justify-center mb-7">
          {/* Anillo orbital externo */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            className={`absolute inset-0 rounded-full border border-dashed ${
              isClaro ? 'border-blue-500/35' : 'border-blue-400/25'
            }`}
          />

          {/* Segundo anillo de energía */}
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-2.5 rounded-full border-2 border-transparent border-t-cyan-400 border-l-blue-500 shadow-[0_0_25px_rgba(56,189,248,0.25)]"
          />

          {/* Tercer anillo rápido */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2.1, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-5 rounded-full border-2 border-transparent border-b-blue-400/80 border-r-indigo-400/60"
          />

          {/* Pulso central con Logo ThunderShock */}
          <motion.div
            animate={{ scale: [0.96, 1.04, 0.96] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className={`relative w-24 h-24 rounded-3xl flex items-center justify-center backdrop-blur-xl border shadow-2xl ${
              isClaro
                ? 'bg-white/85 border-blue-200 shadow-blue-500/15'
                : 'bg-slate-900/85 border-white/10 shadow-cyan-500/20'
            }`}
          >
            {!logoError ? (
              <img
                src={logoSrc}
                alt="ThunderShock"
                className="w-16 h-16 object-contain drop-shadow-[0_0_12px_rgba(59,130,246,0.45)]"
                onError={() => setLogoError(true)}
              />
            ) : (
              <Zap className="w-11 h-11 text-cyan-400" />
            )}
          </motion.div>
        </div>

        {/* Marca y subtítulo */}
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-500 bg-clip-text text-transparent"
        >
          ThunderShock
        </motion.h1>

        <p
          className={`mt-1.5 text-xs font-semibold uppercase tracking-[0.24em] ${
            isClaro ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          Monitoreo Eléctrico Inteligente
        </p>

        {/* Barra de carga energética */}
        <div
          className={`mt-7 w-64 sm:w-72 h-1.5 rounded-full overflow-hidden border ${
            isClaro
              ? 'bg-slate-200/80 border-slate-300/60'
              : 'bg-slate-800/90 border-white/5'
          }`}
        >
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '200%' }}
            transition={{ duration: 1.45, repeat: Infinity, ease: 'easeInOut' }}
            className="w-1/2 h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-blue-500 shadow-[0_0_14px_rgba(34,211,238,0.8)]"
          />
        </div>

        {/* Estado dinámico de telemetría */}
        <div className="mt-4 flex items-center gap-2.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
          </span>
          <motion.p
            key={message}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`text-xs sm:text-sm font-medium ${
              isClaro ? 'text-slate-600' : 'text-slate-300'
            }`}
          >
            {message}
          </motion.p>
        </div>

        <p
          className={`mt-2 text-[11px] tracking-wide ${
            isClaro ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {submessage}
        </p>
      </div>
    </motion.div>
  );
}
