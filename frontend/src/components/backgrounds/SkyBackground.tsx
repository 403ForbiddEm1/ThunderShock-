import { useEffect, useRef } from 'react';

interface Cloud {
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  speed: number;
}

export function SkyBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cloudsRef = useRef<Cloud[]>([]);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Inicializar nubes - más sutiles y elegantes
    const cloudCount = 6;
    cloudsRef.current = Array.from({ length: cloudCount }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height * 0.5 + canvas.height * 0.1,
      width: 250 + Math.random() * 400,
      height: 80 + Math.random() * 100,
      opacity: 0.08 + Math.random() * 0.12,
      speed: 0.03 + Math.random() * 0.07,
    }));

    const drawCloud = (cloud: Cloud) => {
      const gradient = ctx.createRadialGradient(
        cloud.x + cloud.width / 2,
        cloud.y + cloud.height / 2,
        0,
        cloud.x + cloud.width / 2,
        cloud.y + cloud.height / 2,
        cloud.width / 2
      );
      gradient.addColorStop(0, `rgba(255, 255, 255, ${cloud.opacity})`);
      gradient.addColorStop(0.5, `rgba(255, 255, 255, ${cloud.opacity * 0.5})`);
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(
        cloud.x + cloud.width / 2,
        cloud.y + cloud.height / 2,
        cloud.width / 2,
        cloud.height / 2,
        0, 0, Math.PI * 2
      );
      ctx.fill();
    };

    const animate = () => {
      // Fondo gradiente celeste claro - más suave y elegante
      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      gradient.addColorStop(0, '#e0f2fe'); // sky-100
      gradient.addColorStop(0.3, '#f0f9ff'); // sky-50
      gradient.addColorStop(0.7, '#f8fafc'); // slate-50
      gradient.addColorStop(1, '#ffffff');
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Dibujar y mover nubes
      cloudsRef.current.forEach(cloud => {
        drawCloud(cloud);

        // Movimiento horizontal muy lento
        cloud.x += cloud.speed;

        // Reset cuando sale de pantalla
        if (cloud.x > canvas.width + cloud.width / 2) {
          cloud.x = -cloud.width;
          cloud.y = Math.random() * canvas.height * 0.5 + canvas.height * 0.1;
        }
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full -z-10"
      style={{ background: 'transparent' }}
    />
  );
}
