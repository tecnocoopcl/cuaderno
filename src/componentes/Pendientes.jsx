import { useState } from 'react';
import { editarDia } from '../cuaderno/indice';
import { esFecha, etiquetaDe, hoy, tituloDe } from '../cuaderno/pagina';
import { inline } from '../cuaderno/markdown';
import { avisar } from '../pod/solid';
import { hrefDe, Link } from '../ruta';

/**
 * Tareas sin marcar de días anteriores a `hasta`, de la más vieja a la más
 * nueva, y después las de las páginas sueltas, que no tienen día. Cada una
 * recuerda su página y su posición para poder marcarla allá.
 */
export function pendientesDe(paginas, hasta) {
  const lista = [];
  for (const [fecha, bloques] of paginas) {
    if (esFecha(fecha) && fecha >= hasta) continue;
    bloques.forEach((b, indice) => b.tipo === 'tarea' && !b.hecha && lista.push({ fecha, indice, bloque: b }));
  }
  const orden = (p) => (esFecha(p.fecha) ? `0${p.fecha}` : `1${p.fecha}`);
  return lista.sort((a, b) => orden(a).localeCompare(orden(b), 'es') || a.indice - b.indice);
}

/** ¿El bloque en esa posición sigue siendo la misma tarea pendiente? */
const sigueAhi = (bloques, p) => {
  const b = bloques[p.indice];
  return b?.tipo === 'tarea' && !b.hecha && b.texto === p.bloque.texto;
};

export function Pendientes({ cuaderno, indice }) {
  const hoyF = hoy();
  const lista = pendientesDe(indice.paginas, hoyF);
  const [ocupadas, setOcupadas] = useState(() => new Set());

  async function enDia(p, accion) {
    const clave = `${p.fecha}:${p.indice}`;
    setOcupadas((s) => new Set(s).add(clave));
    try {
      const bloques = await editarDia(cuaderno, p.fecha, (bs) => (sigueAhi(bs, p) ? accion(bs) : null));
      if (bloques) indice.actualizar(p.fecha, bloques);
      else avisar(`Esa tarea cambió en ${esFecha(p.fecha) ? 'su día' : 'su página'}; vuelve a mirarla allá.`, 'error');
      return Boolean(bloques);
    } catch (err) {
      avisar(err.message, 'error');
      return false;
    } finally {
      setOcupadas((s) => {
        const n = new Set(s);
        n.delete(clave);
        return n;
      });
    }
  }

  const marcar = (p) => enDia(p, (bs) => bs.map((b, i) => (i === p.indice ? { ...b, hecha: true } : b)));

  const porDia = [];
  for (const p of lista) {
    if (porDia.at(-1)?.fecha !== p.fecha) porDia.push({ fecha: p.fecha, tareas: [] });
    porDia.at(-1).tareas.push(p);
  }

  return (
    <article className="pagina">
      <header className="pagina__cabeza">
        <h1 className="pagina__titulo">Pendientes</h1>
        <p className="pagina__bajada">Tareas sin marcar de días anteriores y de tus páginas.</p>
      </header>
      {indice.dias === null ? (
        <p className="pagina__vacia">Leyendo el cuaderno…</p>
      ) : porDia.length === 0 ? (
        <p className="pagina__vacia">No quedan tareas pendientes de días anteriores ni de tus páginas.</p>
      ) : (
        porDia.map((g) => (
          <section key={g.fecha} className="pendientes__dia">
            <h2><Link href={hrefDe(g.fecha)} title={tituloDe(g.fecha)}>{etiquetaDe(g.fecha)}</Link></h2>
            <ul className="bloques">
              {g.tareas.map((p) => {
                const ocupada = ocupadas.has(`${p.fecha}:${p.indice}`);
                return (
                  <li key={`${p.fecha}:${p.indice}`} className="bloque bloque--tarea">
                    <span className="bloque__hora">{p.bloque.hora ?? ''}</span>
                    <div className="bloque__cuerpo">
                      <input type="checkbox" className="bloque__casilla" checked={false} disabled={ocupada} aria-label="Marcar como hecha" onChange={() => marcar(p)} />
                      <span className="bloque__texto">{inline(p.bloque.texto.replace(/\n/g, ' '))}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </article>
  );
}
