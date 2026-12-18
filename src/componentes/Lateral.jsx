import { useMemo } from 'react';
import { etiquetaCorta, hoy, mesDe } from '../cuaderno/pagina';
import { hrefDia, Link } from '../ruta';
import { pendientesDe } from './Pendientes';

const TIPOS = ['imagen', 'sonido', 'video'];

/** Qué tipos de medio tiene un día (para los puntos de color). */
function tiposDe(bloques) {
  const tiene = new Set(bloques?.map((b) => b.tipo));
  return TIPOS.filter((t) => tiene.has(t));
}

export function Lateral({ ruta, indice, abierto, onCerrar, pie }) {
  const hoyF = hoy();
  const fechas = useMemo(() => {
    const todas = new Set(indice.dias ?? []);
    todas.add(hoyF);
    return [...todas].sort().reverse();
  }, [indice.dias, hoyF]);

  const porMes = useMemo(() => {
    const grupos = [];
    for (const f of fechas) {
      const mes = mesDe(f);
      if (grupos.at(-1)?.mes !== mes) grupos.push({ mes, fechas: [] });
      grupos.at(-1).fechas.push(f);
    }
    return grupos;
  }, [fechas]);

  const nPendientes = useMemo(() => pendientesDe(indice.paginas, hoyF).length, [indice.paginas, hoyF]);
  const actual = ruta.vista === 'dia' ? ruta.fecha : null;

  return (
    <>
      {abierto && <div className="lateral-fondo" onClick={onCerrar} aria-hidden="true" />}
      <nav className="lateral" aria-label="Días del cuaderno" hidden={!abierto}>
        <div className="lateral__vistas">
          <Link href="/pendientes" className={`lateral__item${ruta.vista === 'pendientes' ? ' activo' : ''}`} aria-current={ruta.vista === 'pendientes' ? 'page' : undefined}>
            <span>Pendientes</span>
            {nPendientes > 0 && <span className="contador">{nPendientes}</span>}
          </Link>
          <Link href="/hoja" className={`lateral__item${ruta.vista === 'hoja' ? ' activo' : ''}`} aria-current={ruta.vista === 'hoja' ? 'page' : undefined}>
            <span>Hoja de contacto</span>
          </Link>
        </div>
        <div className="lateral__dias">
          {porMes.map((g) => (
            <section key={g.mes}>
              <h2 className="lateral__mes">{g.mes}</h2>
              <ul>
                {g.fechas.map((f) => (
                  <li key={f}>
                    <Link href={hrefDia(f)} className={`lateral__item${f === actual ? ' activo' : ''}`} aria-current={f === actual ? 'page' : undefined}>
                      <span>{f === hoyF ? `Hoy · ${etiquetaCorta(f)}` : etiquetaCorta(f)}</span>
                      <span className="puntos" aria-label={tiposDe(indice.paginas.get(f)).join(', ') || undefined}>
                        {tiposDe(indice.paginas.get(f)).map((t) => <span key={t} className={`punto punto--${t}`} />)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="lateral__pie">
          <span className="leyenda"><span className="punto punto--imagen" /> imagen <span className="punto punto--sonido" /> sonido <span className="punto punto--video" /> video</span>
          {pie}
        </div>
      </nav>
    </>
  );
}
