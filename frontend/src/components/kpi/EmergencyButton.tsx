import { useState } from 'react';
import { motion } from 'framer-motion';
import { Power, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface EmergencyButtonProps {
  onCorteGeneral: () => void;
}

export function EmergencyButton({ onCorteGeneral }: EmergencyButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cortando, setCortando] = useState(false);

  const handleConfirmarCorte = async () => {
    setCortando(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    onCorteGeneral();
    setCortando(false);
    setDialogOpen(false);
  };

  return (
    <>
      <motion.button
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setDialogOpen(true)}
        className="w-full relative overflow-hidden rounded-2xl bg-gradient-to-r from-red-600 to-red-500 p-4 shadow-lg shadow-red-500/30 hover:shadow-red-500/50 transition-shadow"
      >
        {/* Efecto de pulso */}
        <motion.div
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.1, 0.3]
          }}
          transition={{ 
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute inset-0 bg-red-400 rounded-full blur-xl"
        />
        
        <div className="relative z-10 flex items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
            <Power className="w-6 h-6 text-white" />
          </div>
          <div className="text-left">
            <p className="text-lg font-bold text-white">CORTE DE SUMINISTRO</p>
            <p className="text-xs text-white/70">Apagar todos los dispositivos</p>
          </div>
        </div>
      </motion.button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-slate-900 border-red-500/30 text-white max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-400" />
              </div>
              <DialogTitle className="text-xl text-white">Confirmar Corte General</DialogTitle>
            </div>
            <DialogDescription className="text-white/70">
              Esta acción apagará <strong>TODOS</strong> los dispositivos eléctricos de la vivienda.
              <br /><br />
              ¿Está seguro de que desea continuar?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3 mt-4">
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              className="border-white/20 text-white hover:bg-white/10"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmarCorte}
              disabled={cortando}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {cortando ? 'Cortando...' : 'Confirmar Corte'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
