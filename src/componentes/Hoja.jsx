import { useMemo, useState } from 'react';
import { esMedio, etiquetaCorta, tituloDia } from '../cuaderno/pagina';
import { hrefDia, Link } from '../ruta';
import { Medio } from './Medio';

// Hoja de contacto: todos los medios del cuaderno en un mosaico, del más
// nuevo al más viejo, como la hoja de contacto de un rollo de fotos. Cada
// cuadro lleva a su día.

const FILTROS = [
  { id: 'todo', nombre: 'Todo' },
  { id: 'imagen', nombre: 'Imágenes' },
  { id: 'sonido', nombre: 'Sonidos' },
  { id: 'video', nombre: 'Videos' },
];

export function Hoja({ cuaderno, indice }) {
  const [filtro, setFiltro] = useState('todo');

  const medios = useMemo(() => {
    const lista = [];
    for (const [fecha, bloques] of indice.paginas) {
      bloques.forEach((b, i) => esMedio(b) && lista.push({ fecha, i, bloque: b }));
    }
    return lista.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.i - a.i);
  }, [indice.paginas]);

  const visibles = filtro === 'todo' ? medios : medios.filter((m) => m.bloque.tipo === filtro);

  return (
    <article className="pagina pagina--ancha">
      <header className="pagina__cabeza">
        <h1 className="pagina__titulo">Hoja de contacto</h1>
        <div className="filtros" role="group" aria-label="Mostrar">
          {FILTROS.map((f) => (
            <button key={f.id} type="button" className={`filtro${filtro === f.id ? ' activo' : ''}`} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>
              {f.nombre}
            </button>
          ))}
        </div>
      </header>
      {indice.dias === null ? (
        <p className="pagina__vacia">Leyendo el cuaderno…</p>
      ) : visibles.length === 0 ? (
        <p className="pagina__vacia">Todavía no hay {filtro === 'todo' ? 'imágenes, sonidos ni videos' : FILTROS.find((f) => f.id === filtro).nombre.toLowerCase()} en el cuaderno.</p>
      ) : (
        <ul className="hoja">
          {visibles.map((m) => (
            <li key={`${m.fecha}:${m.bloque.ruta}`}>
              <Link href={hrefDia(m.fecha)} className="hoja__cuadro" title={`${tituloDia(m.fecha)}${m.bloque.hora ? `, ${m.bloque.hora}` : ''}`}>
                <Medio cuaderno={cuaderno} bloque={m.bloque} miniatura />
                <span className="hoja__pie">
                  <span>{etiquetaCorta(m.fecha)}{m.bloque.hora ? ` · ${m.bloque.hora}` : ''}</span>
                  {m.bloque.texto && <span className="hoja__epigrafe">{m.bloque.texto}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
