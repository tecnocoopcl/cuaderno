import { useEffect, useState } from 'react';
import { esFecha, hoy } from './cuaderno/pagina';

// Rutas de la app:
//   /                 → hoy
//   /dia/AAAA-MM-DD   → un día
//   /pendientes       → tareas sin marcar de días anteriores
//   /hoja             → hoja de contacto (todos los medios)

export function leerRuta(pathname = window.location.pathname) {
  const dia = pathname.match(/^\/dia\/(\d{4}-\d{2}-\d{2})\/?$/);
  if (dia && esFecha(dia[1])) return { vista: 'dia', fecha: dia[1] };
  if (/^\/pendientes\/?$/.test(pathname)) return { vista: 'pendientes' };
  if (/^\/hoja\/?$/.test(pathname)) return { vista: 'hoja' };
  return { vista: 'dia', fecha: hoy() };
}

export function navegar(href) {
  if (href === window.location.pathname) return;
  window.history.pushState(null, '', href);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export const hrefDia = (fecha) => `/dia/${fecha}`;

export function useRuta() {
  const [ruta, setRuta] = useState(() => leerRuta());
  useEffect(() => {
    const alCambiar = () => setRuta(leerRuta());
    window.addEventListener('popstate', alCambiar);
    return () => window.removeEventListener('popstate', alCambiar);
  }, []);
  return ruta;
}

/** Enlace interno: navega sin recargar (con Ctrl/Cmd abre aparte, como siempre). */
export function Link({ href, onClick, ...props }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navegar(href);
      }}
      {...props}
    />
  );
}
