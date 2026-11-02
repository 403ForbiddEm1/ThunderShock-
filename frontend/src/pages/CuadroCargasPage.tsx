import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Zap, Edit2, Save, X, Plus, Trash2,
  Wind, Tv, Lightbulb, Laptop, Refrigerator, Power, DollarSign
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { 
  getCuadroCargas, getCategorias, getFases,
  createEquipoCuadroCargas, updateEquipoCuadroCargas,
  deleteEquipoCuadroCargas, updateTarifa
} from '@/services/api';
import type { Categoria, Fase } from '@/types';

const iconosPorCategoria: Record<string, any> = {
  'climatizacion': Wind,
  'Entretenimiento': Tv,
  'Carga/electronicos': Laptop,
  'Iluminacion': Lightbulb,
  'Iluminacion ': Lightbulb,
  'Electrodomesticos': Refrigerator,
  'Electrodomesticos ': Refrigerator,
  'Otros': Power,
};

interface EquipoRowProps {
  equipo: {
    id: string; categoria: string; equipo: string; fase: string;
    voltaje: number; watts: number; amperios: number; referencia: string; activo: boolean;
  };
  onEdit: (equipo: any) => void;
  onDelete: (id: string) => void;
}

function EquipoRow({ equipo, onEdit, onDelete }: EquipoRowProps) {
  const Icono = iconosPorCategoria[equipo.categoria.trim()] || Zap;
  return (
    <tr className="border-b border-white/5 hover:bg-white/5 transition-colors">
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <Icono className="w-4 h-4 text-white/50" />
          <span className="text-sm text-white/70 capitalize">{equipo.categoria}</span>
        </div>
      </td>
      <td className="py-3 px-4 text-sm text-white">{equipo.equipo}</td>
      <td className="py-3 px-4 text-sm text-white/70">{equipo.fase}</td>
      <td className="py-3 px-4 text-sm text-white/70">{equipo.voltaje}V</td>
      <td className="py-3 px-4 text-sm text-white font-medium">{equipo.watts}W</td>
      <td className="py-3 px-4 text-sm text-white/70">{equipo.amperios.toFixed(2)}A</td>
      <td className="py-3 px-4 text-sm text-white/50">{equipo.referencia || '—'}</td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-2">
          <button onClick={() => onEdit(equipo)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors">
            <Edit2 className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete(equipo.id)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/50 hover:text-red-400 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export function CuadroCargasPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cuadroData, setCuadroData] = useState<any>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [fases, setFases] = useState<Fase[]>([]);
  const [habitacionesLista, setHabitacionesLista] = useState<{ id: string; nombre: string }[]>([]);

  const [tarifa, setTarifa] = useState(9.50);
  const [bcv, setBcv] = useState(0);
  const [editandoTarifa, setEditandoTarifa] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [equipoEditando, setEquipoEditando] = useState<any>(null);
  const [esNuevo, setEsNuevo] = useState(false);
  const { toast } = useToast();

  const cargarDatos = async () => {
    try {
      setLoading(true);
      const [cuadro, cats, fasesData] = await Promise.all([
        getCuadroCargas() as Promise<any>,
        getCategorias() as Promise<Categoria[]>,
        getFases() as Promise<Fase[]>,
      ]);
      setCuadroData(cuadro);
      setCategorias(cats);
      setFases(fasesData);
      const habs = (cuadro.habitaciones || []).map((h: any) => ({
        id: h.habitacion_id,
        nombre: h.habitacion_nombre,
      }));
      setHabitacionesLista(habs);
    } catch (err) {
      console.error('Error cargando datos:', err);
      setError('Error al cargar el cuadro de cargas');
      toast({ title: 'Error', description: 'No se pudieron cargar los datos', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargarDatos(); }, []);

  const costoBs = cuadroData?.totales
    ? parseFloat(((cuadroData.totales.potencia_total_kw || 0) * tarifa).toFixed(2))
    : 0;
  const costoUsd = bcv > 0 ? parseFloat((costoBs / bcv).toFixed(2)) : null;

  const handleGuardarTarifa = async () => {
    try {
      await updateTarifa(tarifa, bcv > 0 ? bcv : undefined);
      setEditandoTarifa(false);
      toast({ title: 'Éxito', description: 'Tarifa y tasa BCV actualizadas correctamente' });
    } catch {
      toast({ title: 'Error', description: 'No se pudo actualizar la tarifa', variant: 'destructive' });
    }
  };

  const handleEditar = (equipo: any) => {
    const catMatch = categorias.find(c => c.nombre_categoria.trim() === equipo.categoria.trim());
    const faseMatch = fases.find(f => f.nombre_fase.replace('Fase ', '').toUpperCase() === equipo.fase);
    const habitacionConEquipo = cuadroData.habitaciones.find((hab: any) =>
      hab.equipos.some((e: any) => e.id === equipo.id)
    );
    setEquipoEditando({
      id: equipo.id,
      nombre_equipo: equipo.equipo,
      potencia_w: equipo.watts,
      voltaje: equipo.voltaje,
      corriente_a: equipo.amperios,
      referencia: equipo.referencia || '',
      id_categoria: catMatch?.id_categoria || categorias[0]?.id_categoria,
      id_habitacion: habitacionConEquipo ? parseInt(habitacionConEquipo.habitacion_id) : parseInt(habitacionesLista[0]?.id || '1'),
      id_fase: faseMatch?.id_fase || fases[0]?.id_fase,
    });
    setEsNuevo(false);
    setDialogOpen(true);
  };

  const handleNuevo = () => {
    setEquipoEditando({
      nombre_equipo: '', potencia_w: 0, voltaje: 120, corriente_a: 0,
      referencia: '',
      id_categoria: categorias[0]?.id_categoria,
      id_habitacion: parseInt(habitacionesLista[0]?.id || '1'),
      id_fase: fases[0]?.id_fase,
    });
    setEsNuevo(true);
    setDialogOpen(true);
  };

  const handleEliminar = async (id: string) => {
    if (!confirm('¿Está seguro de eliminar este equipo?')) return;
    try {
      await deleteEquipoCuadroCargas(parseInt(id));
      const cuadroActualizado = await getCuadroCargas() as any;
      setCuadroData(cuadroActualizado);
      toast({ title: 'Éxito', description: 'Equipo eliminado correctamente' });
    } catch {
      toast({ title: 'Error', description: 'No se pudo eliminar el equipo', variant: 'destructive' });
    }
  };

  const handleGuardarEquipo = async () => {
    if (!equipoEditando) return;
    try {
      if (esNuevo) {
        await createEquipoCuadroCargas(equipoEditando);
      } else {
        await updateEquipoCuadroCargas(parseInt(equipoEditando.id), equipoEditando);
      }
      const cuadroActualizado = await getCuadroCargas() as any;
      setCuadroData(cuadroActualizado);
      const habs = (cuadroActualizado.habitaciones || []).map((h: any) => ({ id: h.habitacion_id, nombre: h.habitacion_nombre }));
      setHabitacionesLista(habs);
      setDialogOpen(false);
      setEquipoEditando(null);
      toast({ title: 'Éxito', description: esNuevo ? 'Equipo creado correctamente' : 'Equipo actualizado correctamente' });
    } catch {
      toast({ title: 'Error', description: 'No se pudo guardar el equipo', variant: 'destructive' });
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen"><div className="text-white text-lg">Cargando cuadro de cargas...</div></div>;
  if (error) return <div className="flex items-center justify-center min-h-screen"><div className="text-red-400 text-lg">{error}</div></div>;

  const { habitaciones: habitacionesConEquipos, totales } = cuadroData || { habitaciones: [], totales: {} };

  return (
    <div className="space-y-6 p-6 lg:p-8 pt-20 lg:pt-8">

      {/* Header + Tarifa + BCV */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <Zap className="w-7 h-7 text-yellow-400" />
          Cuadro de Cargas
        </h1>
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
          {editandoTarifa ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/60">Tarifa Bs/kWh</span>
                <Input type="number" value={tarifa} onChange={(e) => setTarifa(parseFloat(e.target.value))} className="w-24 h-8 bg-white/10 border-white/20 text-white" step="0.01" />
              </div>
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-green-400" />
                <span className="text-xs text-white/60">Tasa BCV</span>
                <Input type="number" value={bcv || ''} onChange={(e) => setBcv(parseFloat(e.target.value) || 0)} placeholder="Bs/$" className="w-24 h-8 bg-white/10 border-white/20 text-white" step="0.01" />
              </div>
              <Button size="sm" onClick={handleGuardarTarifa} className="bg-green-600 hover:bg-green-700"><Save className="w-4 h-4" /></Button>
              <Button size="sm" variant="ghost" onClick={() => setEditandoTarifa(false)}><X className="w-4 h-4" /></Button>
            </>
          ) : (
            <>
              <span className="text-sm text-white/60">Tarifa:</span>
              <span className="text-lg font-bold text-white">{tarifa.toFixed(2)} Bs/kWh</span>
              {bcv > 0 && (
                <>
                  <span className="text-white/30">|</span>
                  <DollarSign className="w-4 h-4 text-green-400" />
                  <span className="text-sm text-white/60">BCV:</span>
                  <span className="text-lg font-bold text-green-400">{bcv.toFixed(2)} Bs/$</span>
                </>
              )}
              {costoUsd !== null && (
                <>
                  <span className="text-white/30">|</span>
                  <span className="text-sm text-white/60">Costo USD:</span>
                  <span className="text-lg font-bold text-green-300">${costoUsd}</span>
                </>
              )}
              <button onClick={() => setEditandoTarifa(true)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white"><Edit2 className="w-4 h-4" /></button>
            </>
          )}
        </div>
      </div>

      {/* Mini mapa */}
      <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
        <p className="text-sm text-white/60 mb-3">Habitaciones</p>
        <div className="flex flex-wrap gap-2">
          {habitacionesConEquipos.map((h: any) => (
            <button key={h.habitacion_id} onClick={() => document.getElementById(`habitacion-${h.habitacion_id}`)?.scrollIntoView({ behavior: 'smooth' })} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm transition-colors">
              {h.habitacion_nombre}
            </button>
          ))}
        </div>
      </div>

      {/* Botón nuevo equipo */}
      <Button onClick={handleNuevo} className="bg-blue-600 hover:bg-blue-700 text-white">
        <Plus className="w-4 h-4 mr-2" />Agregar Equipo
      </Button>

      {/* Tablas por habitación */}
      <div className="space-y-8">
        {habitacionesConEquipos.map((habitacion: any) => (
          <motion.div
            key={habitacion.habitacion_id}
            id={`habitacion-${habitacion.habitacion_id}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 overflow-hidden"
          >
            <div className="p-4 bg-white/5 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">{habitacion.habitacion_nombre}</h3>
              <span className="text-sm text-white/60">Total: {habitacion.total_watts}W</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Categoría</th>
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Equipo</th>
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Fase</th>
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Voltaje</th>
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Watts</th>
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Amperios</th>
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Referencia</th>
                    <th className="py-3 px-4 text-left text-xs font-medium text-white/50 uppercase">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {habitacion.equipos.map((equipo: any) => (
                    <EquipoRow key={equipo.id} equipo={equipo} onEdit={handleEditar} onDelete={handleEliminar} />
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Totales */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-6 rounded-2xl bg-gradient-to-br from-blue-600/20 to-blue-500/20 border border-blue-500/30">
          <p className="text-sm text-white/60 mb-2">FASE A</p>
          <p className="text-2xl font-bold text-white">{totales.fase_a_w?.toLocaleString() || 0} W</p>
          <p className="text-sm text-white/50 mt-1">{((totales.fase_a_w || 0) / 120).toFixed(2)} A</p>
        </div>
        <div className="p-6 rounded-2xl bg-gradient-to-br from-purple-600/20 to-purple-500/20 border border-purple-500/30">
          <p className="text-sm text-white/60 mb-2">FASE B</p>
          <p className="text-2xl font-bold text-white">{totales.fase_b_w?.toLocaleString() || 0} W</p>
          <p className="text-sm text-white/50 mt-1">{((totales.fase_b_w || 0) / 120).toFixed(2)} A</p>
        </div>
        <div className={`p-6 rounded-2xl border ${totales.desbalance_porcentaje > 40 ? 'bg-gradient-to-br from-red-600/20 to-red-500/20 border-red-500/30' : 'bg-gradient-to-br from-green-600/20 to-green-500/20 border-green-500/30'}`}>
          <p className="text-sm text-white/60 mb-2">POTENCIA TOTAL</p>
          <p className="text-3xl font-bold text-white">{totales.potencia_total_w?.toLocaleString() || 0} W</p>
          <p className={`text-sm mt-1 ${totales.desbalance_porcentaje > 40 ? 'text-red-400' : 'text-green-400'}`}>
            Desbalance: {totales.desbalance_porcentaje?.toFixed(1)}% {totales.desbalance_porcentaje > 40 && '⚠️'}
          </p>
          {costoUsd !== null && <p className="text-sm text-green-300 mt-1">${costoUsd} USD</p>}
        </div>
      </div>

      {/* Dialog agregar / editar equipo */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-slate-900 border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{esNuevo ? 'Nuevo Equipo' : 'Editar Equipo'}</DialogTitle>
          </DialogHeader>
          {equipoEditando && (
            <div className="space-y-4 py-4">

              {/* Nombre */}
              <div>
                <Label className="text-white/80">Nombre del equipo</Label>
                <Input value={equipoEditando.nombre_equipo} onChange={(e) => setEquipoEditando({ ...equipoEditando, nombre_equipo: e.target.value })} placeholder="Ej: Aire 12k BTU" className="bg-white/10 border-white/20 text-white" />
              </div>

              {/* Potencia y Voltaje */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-white/80">Potencia (W)</Label>
                  <Input type="number" value={equipoEditando.potencia_w} onChange={(e) => setEquipoEditando({ ...equipoEditando, potencia_w: parseInt(e.target.value) })} className="bg-white/10 border-white/20 text-white" />
                </div>
                <div>
                  <Label className="text-white/80">Voltaje (V)</Label>
                  <Input type="number" value={equipoEditando.voltaje} onChange={(e) => setEquipoEditando({ ...equipoEditando, voltaje: parseInt(e.target.value) })} className="bg-white/10 border-white/20 text-white" />
                </div>
              </div>

              {/* Corriente y Fase */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-white/80">Corriente (A)</Label>
                  <Input type="number" step="0.01" value={equipoEditando.corriente_a} onChange={(e) => setEquipoEditando({ ...equipoEditando, corriente_a: parseFloat(e.target.value) })} className="bg-white/10 border-white/20 text-white" />
                </div>
                <div>
                  <Label className="text-white/80">Fase</Label>
                  <Select value={equipoEditando.id_fase?.toString()} onValueChange={(v) => setEquipoEditando({ ...equipoEditando, id_fase: parseInt(v) })}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-slate-800 border-white/10">
                      {fases.map(f => <SelectItem key={f.id_fase} value={f.id_fase.toString()} className="text-white">{f.nombre_fase}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Categoría y Habitación */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-white/80">Categoría</Label>
                  <Select value={equipoEditando.id_categoria?.toString()} onValueChange={(v) => setEquipoEditando({ ...equipoEditando, id_categoria: parseInt(v) })}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-slate-800 border-white/10">
                      {categorias.map(c => <SelectItem key={c.id_categoria} value={c.id_categoria.toString()} className="text-white">{c.nombre_categoria}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-white/80">Habitación</Label>
                  <Select value={equipoEditando.id_habitacion?.toString()} onValueChange={(v) => setEquipoEditando({ ...equipoEditando, id_habitacion: parseInt(v) })}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-slate-800 border-white/10">
                      {habitacionesLista.map(h => <SelectItem key={h.id} value={h.id} className="text-white">{h.nombre}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Referencia — opcional */}
              <div>
                <Label className="text-white/80">Referencia <span className="text-white/40 text-xs">(opcional)</span></Label>
                <Input
                  value={equipoEditando.referencia}
                  onChange={(e) => setEquipoEditando({ ...equipoEditando, referencia: e.target.value })}
                  placeholder="Ej: Samsung WindFree, LG NeoChef..."
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/30"
                />
              </div>

            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="border-white/20 text-white hover:bg-white/10">Cancelar</Button>
            <Button onClick={handleGuardarEquipo} className="bg-blue-600 hover:bg-blue-700 text-white">
              <Save className="w-4 h-4 mr-2" />Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}