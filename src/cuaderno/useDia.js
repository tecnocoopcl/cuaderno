import { useCallback, useEffect, useRef, useState } from 'react';
import { escribirPagina, leerPagina } from './pagina';
import { ConflictoPod } from '../pod/cuaderno';
import { avisar, confirmar } from '../pod/solid';

// La página de un día, con guardado diferido:
// cada cambio queda al instante en este equipo (localStorage) y sube al pod
// poco después de dejar de editar, al cambiar de día o al ocultar la pestaña.
// La escritura es condicional (ETag): si el día cambió en otro equipo, se
// pregunta en vez de pisarlo.

const ESPERA_MS = 800;
const clave = (base, fecha) => `cuaderno:borrador:${base}${fecha}`;

function leerBorrador(base, fecha) {
  try {
    return JSON.parse(localStorage.getItem(clave(base, fecha)) ?? 'null');
  } catch {
    return null;
  }
}
function guardarBorrador(base, fecha, borrador) {
  try {
    localStorage.setItem(clave(base, fecha), JSON.stringify(borrador));
  } catch {
    /* sin localStorage: sin red de seguridad local, la app sigue */
  }
}
function borrarBorrador(base, fecha) {
  try {
    localStorage.removeItem(clave(base, fecha));
  } catch {
    /* ídem */
  }
}

export function useDia(cuaderno, fecha, { alCrear } = {}) {
  const [estado, setEstado] = useState({ fecha, bloques: [], cargando: true, error: null });
  const meta = useRef({ etag: null, enPod: null, pendiente: null, temporizador: null, enVuelo: null });
  const alCrearRef = useRef(alCrear);
  alCrearRef.current = alCrear;

  const cargar = useCallback(async () => {
    const m = meta.current;
    try {
      const pod = await cuaderno.leerDia(fecha);
      m.etag = pod?.etag ?? null;
      m.enPod = pod?.texto ?? null;
      const borrador = leerBorrador(cuaderno.base, fecha);
      let texto = pod?.texto ?? '';
      if (borrador && borrador.texto !== pod?.texto) {
        // Un cambio de este equipo que no alcanzó a subir. Si el pod sigue
        // como estaba cuando se escribió, se recupera; si no, se pregunta.
        const intacto = (pod?.texto ?? null) === (borrador.original ?? null);
        const recuperar =
          intacto ||
          (await confirmar('Hay cambios de este equipo que no alcanzaron a guardarse, y la página también cambió en otro lado. ¿Recuperar los de este equipo?', {
            title: 'Cambios sin guardar',
            confirmLabel: 'Recuperar',
            danger: false,
          }));
        if (recuperar) {
          texto = borrador.texto;
          m.pendiente = texto;
          programar();
        } else {
          borrarBorrador(cuaderno.base, fecha);
        }
      } else if (borrador) {
        borrarBorrador(cuaderno.base, fecha);
      }
      setEstado({ fecha, bloques: leerPagina(texto), cargando: false, error: null });
    } catch (err) {
      setEstado({ fecha, bloques: [], cargando: false, error: err.message });
    }
    // programar se define abajo y no cambia entre renders de la misma fecha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cuaderno, fecha]);

  const subir = useCallback(async () => {
    const m = meta.current;
    clearTimeout(m.temporizador);
    if (m.enVuelo) await m.enVuelo.catch(() => {});
    const texto = m.pendiente;
    if (texto == null) return;
    m.pendiente = null;
    const nueva = m.enPod == null;
    m.enVuelo = (async () => {
      try {
        m.etag = await cuaderno.guardarDia(fecha, texto, { etag: m.etag });
      } catch (err) {
        if (!(err instanceof ConflictoPod)) throw err;
        const pod = await cuaderno.leerDia(fecha);
        if (pod?.texto === texto) {
          m.etag = pod.etag; // un guardado anterior ya había llegado
        } else {
          const mia = await confirmar('Esta página cambió en otro equipo mientras la editabas. ¿Guardar tu versión encima?', {
            title: 'La página cambió',
            confirmLabel: 'Guardar la mía',
            danger: false,
          });
          if (!mia) {
            m.etag = pod?.etag ?? null;
            m.enPod = pod?.texto ?? null;
            borrarBorrador(cuaderno.base, fecha);
            setEstado((e) => ({ ...e, bloques: leerPagina(pod?.texto ?? '') }));
            return;
          }
          m.etag = await cuaderno.guardarDia(fecha, texto, { forzar: true });
        }
      }
      m.enPod = texto;
      if (m.pendiente == null) borrarBorrador(cuaderno.base, fecha);
      if (nueva) alCrearRef.current?.(fecha);
    })();
    try {
      await m.enVuelo;
    } catch (err) {
      // Queda el borrador local; se reintenta en un rato.
      m.pendiente ??= texto;
      avisar(`No se pudo guardar: ${err.message}. Se reintentará.`, 'error');
      clearTimeout(m.temporizador);
      m.temporizador = setTimeout(() => subir(), 30_000);
    } finally {
      m.enVuelo = null;
    }
  }, [cuaderno, fecha]);

  function programar() {
    const m = meta.current;
    clearTimeout(m.temporizador);
    m.temporizador = setTimeout(() => subir(), ESPERA_MS);
  }

  useEffect(() => {
    meta.current = { etag: null, enPod: null, pendiente: null, temporizador: null, enVuelo: null };
    setEstado({ fecha, bloques: [], cargando: true, error: null });
    cargar();
    cuaderno.vigilar([fecha]);
    const quitar = cuaderno.alCambiar((fechas) => {
      const m = meta.current;
      if (fechas.includes(fecha) && m.pendiente == null && !m.enVuelo) cargar();
    });
    const alOcultar = () => document.visibilityState === 'hidden' && subir();
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      quitar();
      document.removeEventListener('visibilitychange', alOcultar);
      subir(); // al cambiar de día, lo pendiente sube igual
    };
  }, [cuaderno, fecha, cargar, subir]);

  /** Aplica fn a los bloques y deja el cambio en camino al pod. */
  const cambiar = useCallback(
    (fn) => {
      setEstado((e) => {
        const bloques = fn(e.bloques);
        if (bloques === e.bloques) return e;
        const texto = escribirPagina(fecha, bloques);
        const m = meta.current;
        m.pendiente = texto;
        guardarBorrador(cuaderno.base, fecha, { texto, original: m.enPod });
        programar();
        return { ...e, bloques };
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cuaderno, fecha, subir]
  );

  return { ...estado, cambiar, guardarYa: subir };
}
