import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import type { Usuario } from '@/types';
import {
  login as loginAPI,
  getValidToken,
  decodeJwtClaims,
  saveAuthToken,
  clearAuthSession,
  checkBackendHealth,
  AUTH_UNAUTHORIZED_EVENT,
} from '@/services/api';

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutos de inactividad
const MIN_BOOT_SPLASH_MS = 1100; // Duración mínima suave para la pantalla de carga inicial

interface AuthContextType {
  usuario: Usuario | null;
  login: (usuario: string, password: string, rol: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isTransitioning: boolean;
  bootMessage: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [bootMessage, setBootMessage] = useState('Inicializando núcleo eléctrico...');

  const expiryTimerRef = useRef<number | null>(null);
  const inactivityTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      window.clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
    if (inactivityTimerRef.current !== null) {
      window.clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
  }, []);

  const logout = useCallback(() => {
    clearTimers();
    clearAuthSession(false);
    setUsuario(null);
  }, [clearTimers]);

  const scheduleJwtExpiryLogout = useCallback(
    (exp?: number) => {
      if (!exp) return;
      if (expiryTimerRef.current !== null) {
        window.clearTimeout(expiryTimerRef.current);
      }
      const remainingMs = Math.max(0, exp * 1000 - Date.now() - 3000);
      expiryTimerRef.current = window.setTimeout(() => {
        logout();
      }, remainingMs);
    },
    [logout]
  );

  // Secuencia de arranque segura: valida JWT y comprueba estado del servidor
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      const startTime = Date.now();
      setBootMessage('Verificando sesión segura y cifrado JWT...');

      const token = getValidToken();
      if (token) {
        const claims = decodeJwtClaims(token);
        if (claims && !cancelled) {
          // Construir identidad directamente desde los claims del JWT (evita alteración de rol en storage)
          setUsuario({
            id: claims.id,
            id_usuario: claims.id,
            nombre: claims.nombre,
            correo: claims.correo,
            rol: claims.rol,
          });
          scheduleJwtExpiryLogout(claims.exp);
        }
      }

      setBootMessage('Sincronizando telemetría con el servidor...');
      await checkBackendHealth();

      const elapsed = Date.now() - startTime;
      if (elapsed < MIN_BOOT_SPLASH_MS) {
        await new Promise((r) => setTimeout(r, MIN_BOOT_SPLASH_MS - elapsed));
      }

      if (!cancelled) {
        setIsInitializing(false);
      }
    };

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [scheduleJwtExpiryLogout]);

  // Escuchar eventos globales 401 Unauthorized emitidos por api.ts
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [logout]);

  // Auto-cierre de sesión por inactividad prolongada (30 min)
  useEffect(() => {
    if (!usuario) return;

    let lastReset = 0;
    const resetInactivity = () => {
      const now = Date.now();
      if (now - lastReset < 5000) return; // Throttle cada 5s
      lastReset = now;

      if (inactivityTimerRef.current !== null) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = window.setTimeout(() => {
        logout();
      }, INACTIVITY_TIMEOUT_MS);
    };

    resetInactivity();
    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'touchstart',
    ];
    events.forEach((ev) => window.addEventListener(ev, resetInactivity, { passive: true }));

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetInactivity));
      if (inactivityTimerRef.current !== null) {
        window.clearTimeout(inactivityTimerRef.current);
      }
    };
  }, [usuario, logout]);

  const login = async (
    usuarioInput: string,
    password: string,
    rol: string
  ): Promise<boolean> => {
    try {
      const respuesta = await loginAPI(usuarioInput, password, rol);
      const claims = decodeJwtClaims(respuesta.token);
      if (!claims) return false;

      setIsTransitioning(true);
      setBootMessage('Cargando panel eléctrico y telemetría de fases...');

      saveAuthToken(respuesta.token);
      scheduleJwtExpiryLogout(claims.exp);

      setUsuario({
        id: claims.id,
        id_usuario: claims.id,
        nombre: claims.nombre,
        correo: claims.correo,
        rol: claims.rol,
      });

      await new Promise((r) => setTimeout(r, 650));
      setIsTransitioning(false);
      return true;
    } catch {
      setIsTransitioning(false);
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        usuario,
        login,
        logout,
        isAuthenticated: usuario !== null,
        isInitializing,
        isTransitioning,
        bootMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}
