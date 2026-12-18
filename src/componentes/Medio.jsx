import { useEffect, useRef, useState } from 'react';
import { Icono } from './Icono';

// Un medio del pod (imagen, sonido o video). Se baja con la sesión recién
// cuando entra en pantalla: una hoja de contacto con cien fotos no tiene que
// traerlas todas de una vez.
export function Medio({ cuaderno, bloque, miniatura = false }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [src, setSrc] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setVisible(true);
    const obs = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: '200px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    // En la hoja de contacto, sonido y video se muestran como ficha: no se bajan.
    if (miniatura && bloque.tipo !== 'imagen') return;
    let vivo = true;
    cuaderno.leerMedio(bloque.ruta).then((u) => vivo && setSrc(u), (err) => vivo && setError(err.message));
    return () => {
      vivo = false;
    };
  }, [visible, cuaderno, bloque.ruta, bloque.tipo, miniatura]);

  const alt = bloque.texto || '';
  let contenido;
  if (error) contenido = <span className="medio__error">No se pudo cargar: {error}</span>;
  else if (miniatura && bloque.tipo !== 'imagen') contenido = <span className="medio__ficha"><Icono nombre={bloque.tipo === 'sonido' ? 'sonido' : 'reproducir'} tamano={28} /></span>;
  else if (!src) contenido = <span className="medio__cargando">Cargando…</span>;
  else if (bloque.tipo === 'imagen') contenido = <img src={src} alt={alt} loading="lazy" />;
  else if (bloque.tipo === 'sonido') contenido = <audio src={src} controls preload="metadata" aria-label={alt || 'Sonido'} />;
  else contenido = <video src={src} controls playsInline preload="metadata" aria-label={alt || 'Video'} />;

  return (
    <div ref={ref} className={`medio medio--${bloque.tipo}${miniatura ? ' medio--mini' : ''}`}>
      {contenido}
    </div>
  );
}
