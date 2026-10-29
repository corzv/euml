import { useEffect, useState } from 'react';

/** Tiempo en milisegundos que avanza mientras `running` es verdadero (para los paquetes en movimiento). */
export function useClock(running: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const start = performance.now() - now;
    const tick = (t: number) => {
      setNow(t - start);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);
  return now;
}
