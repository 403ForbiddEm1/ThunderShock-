import { 
  Home, LayoutGrid, Zap, History, Calculator, Info, LogOut, Menu, X, User
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import type { Pagina } from '@/types';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SidebarProps {
  paginaActual: Pagina;
  diaSeleccionado?: string | null;
  onNavegar: (pagina: Pagina) => void;
}

const menuItems: { id: Pagina; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'esquema', label: 'Esquema', icon: LayoutGrid },
  { id: 'cuadro-cargas', label: 'Cuadro de Cargas', icon: Zap },
  { id: 'historial', label: 'Historial', icon: History },
  { id: 'modelo-matematico', label: 'Modelo Matemático', icon: Calculator },
];

export function Sidebar({ paginaActual, diaSeleccionado, onNavegar }: SidebarProps) {
  const { usuario, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavegar = (pagina: Pagina) => {
    onNavegar(pagina);
    setMobileOpen(false);
  };

  const sidebarBg = 'bg-slate-900/80 border-white/10';
  const textColor = 'text-white';
  const textMuted = 'text-white/60';
  const borderColor = 'border-white/10';
  const hoverBg = 'hover:bg-white/10';
  const activeBg = 'bg-gradient-to-r from-blue-600/80 to-blue-500/80 text-white shadow-lg shadow-blue-500/20';

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className={`p-6 border-b ${borderColor}`}>
        <div className="flex flex-col items-center">
          <img src="/LogoB.png" alt="ThunderShock" className="h-16 w-auto object-contain mb-2" />
          <div className="text-center">
            <h1 className={`text-lg font-bold ${textColor}`}>ThunderShock</h1>
            <p className={`text-xs ${textMuted}`}>Panel de Control</p>
          </div>
        </div>
      </div>

      {/* Usuario */}
      <div className={`p-4 border-b ${borderColor}`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <User className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-medium truncate ${textColor}`}>
              {usuario?.nombre || 'Usuario'}
            </p>
            <p className={`text-xs ${textMuted}`}>
              {usuario?.rol === 'admin' ? 'Administrador' : 'Usuario Residencial'}
            </p>
          </div>
        </div>
      </div>

      {/* Navegación */}
      <nav className="flex-1 p-4 overflow-hidden">
        <ul className="space-y-1">
          {menuItems.map((item) => (
            <li key={item.id}>
              <button
                onClick={() => handleNavegar(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                  paginaActual === item.id ? activeBg : `${textMuted} ${hoverBg} hover:text-white`
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span className="text-sm font-medium">{item.label}</span>
              </button>

              {item.id === 'historial' && diaSeleccionado && (
                <div className="ml-4 mt-1">
                  <button
                    onClick={() => handleNavegar('historial')}
                    className={`w-full flex items-center gap-2 px-4 py-2 rounded-lg text-xs ${textMuted} hover:text-white hover:bg-white/5 transition-colors`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                    Día: {new Date(diaSeleccionado).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {/* Footer */}
      <div className={`p-4 border-t ${borderColor} space-y-2`}>
        <button
          onClick={() => handleNavegar('acerca')}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
            paginaActual === 'acerca' ? activeBg : `${textMuted} ${hoverBg} hover:text-white`
          }`}
        >
          <Info className="w-5 h-5" />
          <span className="text-sm font-medium">Acerca del Sistema</span>
        </button>

        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 transition-all duration-200"
        >
          <LogOut className="w-5 h-5" />
          <span className="text-sm font-medium">Cerrar Sesión</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-slate-900/90 backdrop-blur-xl border-b border-white/10 z-50 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <img src="/LogoB.png" alt="ThunderShock" className="h-8 w-auto object-contain" />
          <span className="text-lg font-bold text-white">ThunderShock</span>
        </div>
        <button onClick={() => setMobileOpen(!mobileOpen)} className="p-2 rounded-lg text-white/60 hover:bg-white/10">
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
          />
        )}
      </AnimatePresence>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className={`lg:hidden fixed left-0 top-16 bottom-0 w-72 flex flex-col z-50 ${sidebarBg} backdrop-blur-xl border-r`}
          >
            {sidebarContent}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Desktop sidebar */}
      <aside className={`hidden lg:flex fixed left-0 top-0 bottom-0 w-72 flex-col z-50 ${sidebarBg} backdrop-blur-xl border-r`}>
        {sidebarContent}
      </aside>
    </>
  );
}