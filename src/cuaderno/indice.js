import { useCallback, useEffect, useState } from 'react';
import { escribirPagina, esFecha, leerPagina } from './pagina';
import { ConflictoPod } from '../pod/cuaderno';

// Todas las páginas leídas, para lo que cruza días: los puntos de la lista
// lateral, Pendientes y la Hoja de contacto. Se lee en segundo plano, de a
// pocas páginas a la vez; la del día abierto la actualiza la propia página.

const EN_PARALELO = 6;

export function useIndice(cuaderno) {
  const [dias, setDias] = useState(null); // fechas con página, más nueva primero
  const [sueltas, setSueltas] = useState(null); // páginas con nombre, por nombre
  const [paginas, setPaginas] = useState(() => new Map()); // id (fecha o nombre) → bloques
  const [error, setError] = useState(null);

  const leerTodo = useCallback(async () => {
    try {
      const { dias: fechas, sueltas: nombres } = await cuaderno.listar();
      setDias(fechas);
      setSueltas(nombres);
      const cola = [...nombres, ...fechas];
      const trabajar = async () => {
        while (cola.length) {
          const fecha = cola.shift();
          const pod = await cuaderno.leerDia(fecha).catch(() => null);
          if (pod) setPaginas((p) => new Map(p).set(fecha, leerPagina(pod.texto)));
        }
      };
      await Promise.all(Array.from({ length: EN_PARALELO }, trabajar));
    } catch (err) {
      setError(err.message);
    }
  }, [cuaderno]);

  useEffect(() => {
    leerTodo();
    const quitar = cuaderno.alCambiar(async (fechas) => {
      for (const fecha of fechas) {
        const pod = await cuaderno.leerDia(fecha).catch(() => null);
        setPaginas((p) => {
          const n = new Map(p);
          if (pod) n.set(fecha, leerPagina(pod.texto));
          else n.delete(fecha);
          return n;
        });
        if (esFecha(fecha)) setDias((d) => (pod && d && !d.includes(fecha) ? [...d, fecha].sort().reverse() : d));
        else setSueltas((s) => conSuelta(s, fecha, Boolean(pod)));
      }
    });
    return quitar;
  }, [cuaderno, leerTodo]);

  /** La página abierta avisa de sus bloques para que el índice no quede atrás. */
  const actualizar = useCallback((fecha, bloques) => {
    setPaginas((p) => (p.get(fecha) === bloques ? p : new Map(p).set(fecha, bloques)));
  }, []);

  /** Un día o una página suelta recién creada entra a la lista sin releer el cuaderno. */
  const agregarDia = useCallback((id) => {
    if (esFecha(id)) setDias((d) => (d && !d.includes(id) ? [...d, id].sort().reverse() : d));
    else setSueltas((s) => conSuelta(s, id, true));
  }, []);

  return { dias, sueltas, paginas, error, actualizar, agregarDia, recargar: leerTodo };
}

/** La lista de páginas sueltas con `nombre` puesto o quitado, siempre por nombre. */
function conSuelta(lista, nombre, esta) {
  if (!lista) return lista;
  if (esta === lista.includes(nombre)) return lista;
  const nueva = esta ? [...lista, nombre] : lista.filter((n) => n !== nombre);
  return nueva.sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Cambia una página que no está abierta (p. ej. marcar una tarea desde
 * Pendientes): lee, aplica fn y escribe con el ETag; si otro equipo la
 * cambió entre medio, vuelve a leer y reintenta. fn devuelve los bloques
 * nuevos, o null si ya no aplica.
 */
export async function editarDia(cuaderno, fecha, fn) {
  for (let intento = 0; intento < 3; intento++) {
    const pod = await cuaderno.leerDia(fecha);
    if (!pod) return null;
    const bloques = fn(leerPagina(pod.texto));
    if (!bloques) return null;
    try {
      await cuaderno.guardarDia(fecha, escribirPagina(fecha, bloques), { etag: pod.etag });
      return bloques;
    } catch (err) {
      if (!(err instanceof ConflictoPod)) throw err;
    }
  }
  throw new Error('La página cambió varias veces seguidas en otro equipo. Vuelve a intentarlo.');
}
