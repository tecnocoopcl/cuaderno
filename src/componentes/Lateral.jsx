import { useMemo, useState } from 'react';
import { escribirPagina, etiquetaCorta, hoy, mesDe, nombreDePagina } from '../cuaderno/pagina';
import { ConflictoPod } from '../pod/cuaderno';
import { avisar } from '../pod/solid';
import { hrefDe, hrefDia, Link, navegar } from '../ruta';
import { pendientesDe } from './Pendientes';

const TIPOS = ['imagen', 'sonido', 'video'];

/** Qué tipos de medio tiene un día (para los puntos de color). */
function tiposDe(bloques) {
  const tiene = new Set(bloques?.map((b) => b.tipo));
  return TIPOS.filter((t) => tiene.has(t));
}

export function Lateral({ ruta, indice, cuaderno, abierto, onCerrar, pie }) {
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
  const suelta = ruta.vista === 'pagina' ? ruta.id : null;

  return (
    <>
      {abierto && <div className="lateral-fondo" onClick={onCerrar} aria-hidden="true" />}
      <nav className="lateral" aria-label="Índice del cuaderno" hidden={!abierto}>
        <div className="lateral__vistas">
          <Link href="/pendientes" className={`lateral__item${ruta.vista === 'pendientes' ? ' activo' : ''}`} aria-current={ruta.vista === 'pendientes' ? 'page' : undefined}>
            <span>Pendientes</span>
            {nPendientes > 0 && <span className="contador">{nPendientes}</span>}
          </Link>
          <Link href="/hoja" className={`lateral__item${ruta.vista === 'hoja' ? ' activo' : ''}`} aria-current={ruta.vista === 'hoja' ? 'page' : undefined}>
            <span>Hoja de contacto</span>
          </Link>
        </div>
        <section className="lateral__sueltas" aria-label="Páginas">
          <h2 className="lateral__mes">Páginas</h2>
          {indice.sueltas?.length > 0 && (
            <ul>
              {indice.sueltas.map((n) => (
                <li key={n}>
                  <Link href={hrefDe(n)} className={`lateral__item${n === suelta ? ' activo' : ''}`} aria-current={n === suelta ? 'page' : undefined}>
                    <span className="lateral__nombre">{n}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <NuevaPagina cuaderno={cuaderno} indice={indice} />
        </section>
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

/** «Nueva página»: pide el nombre ahí mismo (el iframe de espacio no tiene prompt) y la crea en el pod. */
function NuevaPagina({ cuaderno, indice }) {
  const [abierta, setAbierta] = useState(false);
  const [nombre, setNombre] = useState('');
  const [creando, setCreando] = useState(false);

  async function crear(e) {
    e.preventDefault();
    const n = nombreDePagina(nombre);
    if (!n) return avisar('El nombre no puede estar vacío, llevar barras ni tener forma de fecha.', 'error');
    setCreando(true);
    try {
      // Nace con su título; si ya existía, se abre la que hay.
      await cuaderno.guardarDia(n, escribirPagina(n, [])).catch((err) => {
        if (!(err instanceof ConflictoPod)) throw err;
      });
      indice.agregarDia(n);
      setAbierta(false);
      setNombre('');
      navegar(hrefDe(n));
    } catch (err) {
      avisar(`No se pudo crear la página: ${err.message}`, 'error');
    } finally {
      setCreando(false);
    }
  }

  if (!abierta) {
    return (
      <button type="button" className="lateral__item lateral__nueva" onClick={() => setAbierta(true)}>
        <span>+ Nueva página</span>
      </button>
    );
  }
  return (
    <form className="lateral__crear" onSubmit={crear}>
      <input
        autoFocus
        type="text"
        value={nombre}
        maxLength={80}
        disabled={creando}
        placeholder="Nombre, p. ej. Ideas"
        aria-label="Nombre de la página nueva"
        onChange={(e) => setNombre(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && (setAbierta(false), setNombre(''))}
      />
    </form>
  );
}
