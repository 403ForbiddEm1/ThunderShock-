import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Usuario } from '@/types';
import { login as loginAPI } from '@/services/api';

interface AuthContextType {
  usuario: Usuario | null;
  login: (usuario: string, password: string, rol: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  // Al montar, revisar si ya había una sesión guardada
  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('usuario');
    const token = localStorage.getItem('token');
    if (usuarioGuardado && token) {
      setUsuario(JSON.parse(usuarioGuardado));
    }
  }, []);

  const login = async (usuarioInput: string, password: string, rol: string): Promise<boolean> => {
    try {
      const respuesta = await loginAPI(usuarioInput, password, rol);
      // Guardar token y usuario en localStorage
      localStorage.setItem('token', respuesta.token);
      localStorage.setItem('usuario', JSON.stringify(respuesta.usuario));
      setUsuario(respuesta.usuario as unknown as Usuario);
      return true;
    } catch {
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setUsuario(null);
  };

  return (
    <AuthContext.Provider value={{
      usuario,
      login,
      logout,
      isAuthenticated: usuario !== null,
    }}>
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