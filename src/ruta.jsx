import { useEffect, useState } from 'react';
import { esFecha, hoy, nombreDePagina } from './cuaderno/pagina';

// Rutas de la app:
//   /                 → hoy
//   /dia/AAAA-MM-DD   → un día
//   /pagina/<nombre>  → una página suelta
//   /pendientes       → tareas sin marcar de días anteriores
//   /hoja             → hoja de contacto (todos los medios)

export function leerRuta(pathname = window.location.pathname) {
  const dia = pathname.match(/^\/dia\/(\d{4}-\d{2}-\d{2})\/?$/);
  if (dia && esFecha(dia[1])) return { vista: 'dia', fecha: dia[1] };
  const suelta = pathname.match(/^\/pagina\/([^/]+)\/?$/);
  if (suelta) {
    let nombre = null;
    try {
      nombre = nombreDePagina(decodeURIComponent(suelta[1]));
    } catch {
      /* URL mal codificada: va a hoy */
    }
    if (nombre) return { vista: 'pagina', id: nombre };
  }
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
/** Enlace a un día o a una página suelta. */
export const hrefDe = (id) => (esFecha(id) ? hrefDia(id) : `/pagina/${encodeURIComponent(id)}`);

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
