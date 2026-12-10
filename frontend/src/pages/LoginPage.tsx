import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, User, Lock, Shield, Mail } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { GalaxyBackground } from '@/components/backgrounds/GalaxyBackground';
import { SkyBackground } from '@/components/backgrounds/SkyBackground';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getViviendas, register as registerAPI } from '@/services/api';

export function LoginPage() {
  const { login } = useAuth();
  const { tema } = useTheme();

  // Modo: 'login' | 'registro'
  const [modo, setModo] = useState<'login' | 'registro'>('login');

  // Campos login
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState('admin');

  // Campos registro
  const [regNombre, setRegNombre] = useState('');
  const [regCorreo, setRegCorreo] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRol, setRegRol] = useState('usuario');
  const [regClaveAdmin, setRegClaveAdmin] = useState('');
  const [regIdVivienda, setRegIdVivienda] = useState('');
  const [viviendas, setViviendas] = useState<any[]>([]);

  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [cargando, setCargando] = useState(false);

  const logoSrc = tema === 'oscuro' ? '/LogoB.png' : '/LogoN.png';

  // Cargar viviendas cuando se cambia a modo registro
  useEffect(() => {
    if (modo === 'registro') {
      getViviendas()
        .then((data: any) => setViviendas(data))
        .catch(() => setViviendas([]));
    }
  }, [modo]);

  const cambiarModo = (nuevoModo: 'login' | 'registro') => {
    setError('');
    setExito('');
    setPassword('');
    setRegPassword('');
    setRegClaveAdmin('');
    setModo(nuevoModo);
  };

  // ─── SUBMIT LOGIN ────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cargando) return;

    const cleanUser = usuario.trim();
    if (!cleanUser || !password) {
      setError('Ingrese su usuario y contraseña.');
      return;
    }

    setError('');
    setCargando(true);
    try {
      const ok = await login(cleanUser, password, rol);
      if (!ok) {
        setError('Usuario, rol o contraseña incorrectos');
      } else {
        setPassword('');
      }
    } catch {
      setError('Error al iniciar sesión. Verifique su conexión.');
    } finally {
      setCargando(false);
    }
  };

  // ─── SUBMIT REGISTRO ─────────────────────────────────────────
  const handleRegistro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cargando) return;

    const cleanNombre = regNombre.trim();
    const cleanCorreo = regCorreo.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (cleanNombre.length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    if (!emailRegex.test(cleanCorreo)) {
      setError('Ingrese un correo electrónico válido.');
      return;
    }
    if (regPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (regRol === 'usuario' && !regIdVivienda) {
      setError('Seleccione una vivienda para continuar.');
      return;
    }

    setError('');
    setCargando(true);
    try {
      await registerAPI({
        nombre: cleanNombre,
        correo: cleanCorreo,
        contraseña: regPassword,
        rol: regRol as 'admin' | 'usuario',
        clave_secreta: regRol === 'admin' ? regClaveAdmin : undefined,
        id_vivienda: regRol === 'usuario' ? Number(regIdVivienda) : undefined,
      });
      setRegPassword('');
      setRegClaveAdmin('');
      setExito('Usuario registrado de forma segura. Ahora puedes iniciar sesión.');
      setTimeout(() => cambiarModo('login'), 1800);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al registrar usuario.');
    } finally {
      setCargando(false);
    }
  };

  // ─── CLASES COMUNES ──────────────────────────────────────────
  const inputClass = `pl-10 h-12 rounded-xl border ${
    tema === 'oscuro'
      ? 'bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-blue-500 focus:ring-blue-500/20'
      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-blue-500/20'
  }`;

  const labelClass = tema === 'oscuro' ? 'text-white/80' : 'text-slate-700';
  const iconClass = `absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${
    tema === 'oscuro' ? 'text-white/40' : 'text-slate-400'
  }`;

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* Fondo animado */}
      {tema === 'oscuro' ? <GalaxyBackground /> : <SkyBackground />}

      {/* Card */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md mx-4"
      >
        <div className={`rounded-3xl p-8 backdrop-blur-xl border shadow-2xl ${
          tema === 'oscuro'
            ? 'bg-slate-900/80 border-white/10'
            : 'bg-white/90 border-slate-200/50'
        }`}>

          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="w-32 h-32 mb-4 flex items-center justify-center"
            >
              <img
                src={logoSrc}
                alt="ThunderShock"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </motion.div>
            <h1 className={`text-2xl font-bold ${tema === 'oscuro' ? 'text-white' : 'text-slate-800'}`}>
              ThunderShock
            </h1>
            <p className={`text-sm mt-1 ${tema === 'oscuro' ? 'text-white/60' : 'text-slate-500'}`}>
              {modo === 'login' ? 'Panel de Administración Eléctrica' : 'Crear nueva cuenta'}
            </p>
          </div>

          <AnimatePresence mode="wait">

            {/* ─── FORMULARIO LOGIN ──────────────────────────── */}
            {modo === 'login' && (
              <motion.form
                key="login"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25 }}
                onSubmit={handleLogin}
                className="space-y-5"
              >
                {/* Usuario */}
                <div className="space-y-2">
                  <Label htmlFor="usuario" className={labelClass}>Usuario</Label>
                  <div className="relative">
                    <User className={iconClass} />
                    <Input
                      id="usuario"
                      type="text"
                      autoComplete="username"
                      maxLength={100}
                      value={usuario}
                      onChange={(e) => setUsuario(e.target.value)}
                      placeholder="Ingrese su usuario"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                {/* Contraseña */}
                <div className="space-y-2">
                  <Label htmlFor="password" className={labelClass}>Contraseña</Label>
                  <div className="relative">
                    <Lock className={iconClass} />
                    <Input
                      id="password"
                      type={mostrarPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Ingrese su contraseña"
                      className={`${inputClass} pr-10`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarPassword(!mostrarPassword)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                        tema === 'oscuro' ? 'text-white/40 hover:text-white/60' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {mostrarPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {/* Rol */}
                <div className="space-y-2">
                  <Label htmlFor="rol" className={labelClass}>Rol</Label>
                  <Select value={rol} onValueChange={setRol}>
                    <SelectTrigger className={`h-12 rounded-xl border ${
                      tema === 'oscuro'
                        ? 'bg-white/5 border-white/10 text-white focus:ring-blue-500/20'
                        : 'bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-500/20'
                    }`}>
                      <div className="flex items-center gap-2">
                        <Shield className={`w-5 h-5 ${tema === 'oscuro' ? 'text-white/40' : 'text-slate-400'}`} />
                        <SelectValue placeholder="Seleccione un rol" />
                      </div>
                    </SelectTrigger>
                    <SelectContent className={tema === 'oscuro' ? 'bg-slate-800 border-white/10' : 'bg-white border-slate-200'}>
                      <SelectItem value="admin" className={tema === 'oscuro' ? 'text-white focus:bg-white/10' : 'text-slate-900'}>
                        Administrador
                      </SelectItem>
                      <SelectItem value="usuario" className={tema === 'oscuro' ? 'text-white focus:bg-white/10' : 'text-slate-900'}>
                        Usuario
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Error */}
                {error && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                    <Alert variant="destructive" className="bg-red-500/10 border-red-500/30 text-red-400">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  </motion.div>
                )}

                {/* Botón */}
                <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                  <Button
                    type="submit"
                    disabled={cargando}
                    className="w-full h-12 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-semibold shadow-lg shadow-blue-500/30 transition-all"
                  >
                    {cargando ? 'Iniciando sesión...' : 'Iniciar Sesión'}
                  </Button>
                </motion.div>
              </motion.form>
            )}

            {/* ─── FORMULARIO REGISTRO ───────────────────────── */}
            {modo === 'registro' && (
              <motion.form
                key="registro"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
                onSubmit={handleRegistro}
                className="space-y-4"
              >
                {/* Nombre */}
                <div className="space-y-2">
                  <Label className={labelClass}>Nombre</Label>
                  <div className="relative">
                    <User className={iconClass} />
                    <Input
                      type="text"
                      value={regNombre}
                      onChange={(e) => setRegNombre(e.target.value)}
                      placeholder="Nombre completo"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                {/* Correo */}
                <div className="space-y-2">
                  <Label className={labelClass}>Correo</Label>
                  <div className="relative">
                    <Mail className={iconClass} />
                    <Input
                      type="email"
                      value={regCorreo}
                      onChange={(e) => setRegCorreo(e.target.value)}
                      placeholder="correo@ejemplo.com"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                {/* Contraseña */}
                <div className="space-y-2">
                  <Label className={labelClass}>Contraseña</Label>
                  <div className="relative">
                    <Lock className={iconClass} />
                    <Input
                      type={mostrarPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Contraseña"
                      className={`${inputClass} pr-10`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarPassword(!mostrarPassword)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                        tema === 'oscuro' ? 'text-white/40 hover:text-white/60' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {mostrarPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {/* Rol */}
                <div className="space-y-2">
                  <Label className={labelClass}>Rol</Label>
                  <Select value={regRol} onValueChange={setRegRol}>
                    <SelectTrigger className={`h-12 rounded-xl border ${
                      tema === 'oscuro'
                        ? 'bg-white/5 border-white/10 text-white focus:ring-blue-500/20'
                        : 'bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-500/20'
                    }`}>
                      <div className="flex items-center gap-2">
                        <Shield className={`w-5 h-5 ${tema === 'oscuro' ? 'text-white/40' : 'text-slate-400'}`} />
                        <SelectValue />
                      </div>
                    </SelectTrigger>
                    <SelectContent className={tema === 'oscuro' ? 'bg-slate-800 border-white/10' : 'bg-white border-slate-200'}>
                      <SelectItem value="usuario" className={tema === 'oscuro' ? 'text-white focus:bg-white/10' : 'text-slate-900'}>
                        Usuario
                      </SelectItem>
                      <SelectItem value="admin" className={tema === 'oscuro' ? 'text-white focus:bg-white/10' : 'text-slate-900'}>
                        Administrador
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Clave admin (solo si rol = admin) */}
                {regRol === 'admin' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-2"
                  >
                    <Label className={labelClass}>Clave de administrador</Label>
                    <div className="relative">
                      <Shield className={iconClass} />
                      <Input
                        type="password"
                        value={regClaveAdmin}
                        onChange={(e) => setRegClaveAdmin(e.target.value)}
                        placeholder="Clave secreta"
                        className={inputClass}
                        required
                      />
                    </div>
                  </motion.div>
                )}

                {/* Vivienda (solo si rol = usuario) */}
                {regRol === 'usuario' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-2"
                  >
                    <Label className={labelClass}>Vivienda</Label>
                    <Select value={regIdVivienda} onValueChange={setRegIdVivienda}>
                      <SelectTrigger className={`h-12 rounded-xl border ${
                        tema === 'oscuro'
                          ? 'bg-white/5 border-white/10 text-white focus:ring-blue-500/20'
                          : 'bg-slate-50 border-slate-200 text-slate-900 focus:ring-blue-500/20'
                      }`}>
                        <SelectValue placeholder="Seleccione una vivienda" />
                      </SelectTrigger>
                      <SelectContent className={tema === 'oscuro' ? 'bg-slate-800 border-white/10' : 'bg-white border-slate-200'}>
                        {viviendas.map((v: any) => (
                          <SelectItem
                            key={v.id_vivienda}
                            value={String(v.id_vivienda)}
                            className={tema === 'oscuro' ? 'text-white focus:bg-white/10' : 'text-slate-900'}
                          >
                            {v.nombre_vivienda} — {v.ciudad}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </motion.div>
                )}

                {/* Error / Éxito */}
                {error && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                    <Alert variant="destructive" className="bg-red-500/10 border-red-500/30 text-red-400">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  </motion.div>
                )}
                {exito && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                    <Alert className="bg-green-500/10 border-green-500/30 text-green-400">
                      <AlertDescription>{exito}</AlertDescription>
                    </Alert>
                  </motion.div>
                )}

                {/* Botón */}
                <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                  <Button
                    type="submit"
                    disabled={cargando}
                    className="w-full h-12 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-semibold shadow-lg shadow-blue-500/30 transition-all"
                  >
                    {cargando ? 'Registrando...' : 'Crear cuenta'}
                  </Button>
                </motion.div>
              </motion.form>
            )}

          </AnimatePresence>

          {/* Footer con toggle login/registro */}
          <div className={`mt-6 pt-6 border-t text-center ${
            tema === 'oscuro' ? 'border-white/10' : 'border-slate-200'
          }`}>
            {modo === 'login' ? (
              <p className={`text-sm ${tema === 'oscuro' ? 'text-white/40' : 'text-slate-500'}`}>
                ¿No tienes cuenta?{' '}
                <button
                  type="button"
                  onClick={() => cambiarModo('registro')}
                  className="text-blue-500 hover:text-blue-400 font-medium transition-colors"
                >
                  Registrarse
                </button>
              </p>
            ) : (
              <p className={`text-sm ${tema === 'oscuro' ? 'text-white/40' : 'text-slate-500'}`}>
                ¿Ya tienes cuenta?{' '}
                <button
                  type="button"
                  onClick={() => cambiarModo('login')}
                  className="text-blue-500 hover:text-blue-400 font-medium transition-colors"
                >
                  Iniciar sesión
                </button>
              </p>
            )}
            <p className={`text-xs mt-3 ${tema === 'oscuro' ? 'text-white/20' : 'text-slate-400'}`}>
              ThunderShock © Sistema de Monitoreo Eléctrico
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}