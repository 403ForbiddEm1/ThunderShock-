import React, { useState, Suspense, lazy } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { DynamicBackground } from '@/components/backgrounds';
import { Sidebar, RightPanel, LoadingScreen } from '@/components/layout';
import { Toaster } from '@/components/ui/toaster';
import { LoginPage } from '@/pages/LoginPage';
import type { Pagina } from '@/types';
import './App.css';

// Carga diferida (Code-Splitting) de módulos pesados para acelerar el arranque
const HomePage = lazy(() =>
  import('@/pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const EsquemaPage = lazy(() =>
  import('@/pages/EsquemaPage').then((m) => ({ default: m.EsquemaPage }))
);
const CuadroCargasPage = lazy(() =>
  import('@/pages/CuadroCargasPage').then((m) => ({ default: m.CuadroCargasPage }))
);
const HistorialPage = lazy(() =>
  import('@/pages/HistorialPage').then((m) => ({ default: m.HistorialPage }))
);
const ModeloMatematicoPage = lazy(() =>
  import('@/pages/ModeloMatematicoPage').then((m) => ({
    default: m.ModeloMatematicoPage,
  }))
);
const AcercaPage = lazy(() =>
  import('@/pages/AcercaPage').then((m) => ({ default: m.AcercaPage }))
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-slate-900/90 border border-red-500/30 p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-xl bg-red-500/20 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>
            <h2 className="text-lg font-bold">Se produjo una interrupción visual</h2>
            <p className="text-sm text-slate-400">
              Por seguridad se detuvo el renderizado de esta vista. Puedes recargar el panel sin perder tus datos del servidor.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Recargar sistema
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const { isAuthenticated, isInitializing, isTransitioning, bootMessage } = useAuth();
  const { tema } = useTheme();
  const [paginaActual, setPaginaActual] = useState<Pagina>('home');
  const [diaSeleccionado] = useState<string | null>(null);

  // Pantalla de carga inicial o transición al iniciar sesión
  if (isInitializing || isTransitioning) {
    return <LoadingScreen mode="fullscreen" message={bootMessage} />;
  }

  if (!isAuthenticated) {
    return (
      <div className={tema}>
        <LoginPage />
      </div>
    );
  }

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
      <DynamicBackground />

      <div className="flex min-h-screen">
        <Sidebar
          paginaActual={paginaActual}
          diaSeleccionado={diaSeleccionado}
          onNavegar={setPaginaActual}
        />

        <main
          className={`flex-1 min-h-screen pt-16 lg:pt-0 lg:ml-72 xl:mr-80 transition-all duration-300 ${
            tema === 'claro' ? 'text-slate-800' : 'text-white'
          }`}
        >
          <Suspense
            fallback={
              <LoadingScreen
                mode="inline"
                message="Cargando módulo eléctrico..."
              />
            }
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={paginaActual}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
                className="min-h-screen"
              >
                {renderPagina()}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>

        <RightPanel pagina={paginaActual} />
      </div>
    </div>
  );
}

function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}

export default App;
