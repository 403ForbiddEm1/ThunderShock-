import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { DynamicBackground } from '@/components/backgrounds';
import { Sidebar, RightPanel } from '@/components/layout';
import { 
  LoginPage, 
  HomePage, 
  EsquemaPage, 
  CuadroCargasPage, 
  HistorialPage, 
  ModeloMatematicoPage, 
  AcercaPage 
} from '@/pages';
import type { Pagina } from '@/types';
import './App.css';

// Componente principal de la aplicación
function AppContent() {
  const { isAuthenticated } = useAuth();
  const { tema } = useTheme();
  const [paginaActual, setPaginaActual] = useState<Pagina>('home');
  const [diaSeleccionado] = useState<string | null>(null);

  // Si no está autenticado, mostrar login
  if (!isAuthenticated) {
    return (
      <div className={tema}>
        <LoginPage />
      </div>
    );
  }

  // Renderizar página actual
  const renderPagina = () => {
    switch (paginaActual) {
      case 'home':
        return <HomePage />;
      case 'esquema':
        return <EsquemaPage onNavegar={(p) => setPaginaActual(p as Pagina)} />;
      case 'cuadro-cargas':
        return <CuadroCargasPage />;
      case 'historial':
        return <HistorialPage />;
      case 'modelo-matematico':
        return <ModeloMatematicoPage />;
      case 'acerca':
        return <AcercaPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className={`min-h-screen ${tema}`}>
      {/* Fondo dinámico */}
      <DynamicBackground />

      {/* Layout principal */}
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <Sidebar 
          paginaActual={paginaActual} 
          diaSeleccionado={diaSeleccionado}
          onNavegar={setPaginaActual}
        />

        {/* Contenido principal - con márgenes para sidebar y rightpanel */}
        <main className={`flex-1 min-h-screen pt-16 lg:pt-0 lg:ml-72 xl:mr-80 transition-all duration-300 ${
          tema === 'claro' ? 'text-slate-800' : 'text-white'
        }`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={paginaActual}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="min-h-screen"
            >
              {renderPagina()}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Right Panel - solo en desktop xl */}
        <RightPanel pagina={paginaActual} />
      </div>
    </div>
  );
}

// Wrapper con providers
function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
