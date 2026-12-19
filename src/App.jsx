import { useEffect, useMemo, useState } from 'react';
import { conectar, desconectar, PROVEEDOR_POR_DEFECTO, resolverProveedor, resolverRaiz } from './pod/solid';
import { crearCuaderno } from './pod/cuaderno';
import { useIndice } from './cuaderno/indice';
import { useRuta } from './ruta';
import { Lateral } from './componentes/Lateral';
import { Pagina } from './componentes/Pagina';
import { Pendientes } from './componentes/Pendientes';
import { Hoja } from './componentes/Hoja';
import { Avisos } from './componentes/Avisos';
import { Icono } from './componentes/Icono';

export default function App({ sesion }) {
  const [raiz, setRaiz] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (sesion.conectada) resolverRaiz(sesion.webId).then(setRaiz, (err) => setError(err.message));
  }, [sesion]);

  if (!sesion.conectada) return <Portada embebida={sesion.embebida} />;
  if (error) return <p className="centro-aviso error">No se pudo abrir tu pod: {error}</p>;
  if (!raiz) return <p className="centro-aviso">Conectando con tu pod…</p>;
  return (
    <>
      <Cuaderno raiz={raiz} sesion={sesion} />
      <Avisos />
    </>
  );
}

function Cuaderno({ raiz, sesion }) {
  const cuaderno = useMemo(() => crearCuaderno(raiz), [raiz]);
  const indice = useIndice(cuaderno);
  const ruta = useRuta();
  const [lateral, setLateral] = useState(() => !window.matchMedia('(max-width: 700px)').matches);

  useEffect(() => {
    if (window.matchMedia('(max-width: 700px)').matches) setLateral(false);
  }, [ruta]);

  return (
    <div className={`app${lateral ? '' : ' app--sin-lateral'}`}>
      <Lateral
        ruta={ruta}
        indice={indice}
        cuaderno={cuaderno}
        abierto={lateral}
        onCerrar={() => setLateral(false)}
        pie={!sesion.embebida && (
          <button type="button" className="enlace" onClick={() => desconectar().then(() => window.location.reload())}>
            Desconectar
          </button>
        )}
      />
      <main className="principal">
        <button type="button" className="boton-lateral" aria-label={lateral ? 'Ocultar el índice' : 'Mostrar el índice'} aria-expanded={lateral} onClick={() => setLateral((v) => !v)}>
          <Icono nombre="menu" />
        </button>
        {ruta.vista === 'dia' && <Pagina key={ruta.fecha} cuaderno={cuaderno} id={ruta.fecha} indice={indice} />}
        {ruta.vista === 'pagina' && <Pagina key={`p:${ruta.id}`} cuaderno={cuaderno} id={ruta.id} indice={indice} />}
        {ruta.vista === 'pendientes' && <Pendientes cuaderno={cuaderno} indice={indice} />}
        {ruta.vista === 'hoja' && <Hoja cuaderno={cuaderno} indice={indice} />}
      </main>
    </div>
  );
}

function Portada({ embebida }) {
  const [entrada, setEntrada] = useState(PROVEEDOR_POR_DEFECTO);
  const [estado, setEstado] = useState({ enviando: false, error: null });

  async function enviar(e) {
    e.preventDefault();
    setEstado({ enviando: true, error: null });
    try {
      await conectar(await resolverProveedor(entrada));
    } catch (err) {
      setEstado({ enviando: false, error: err.message || 'No se pudo conectar.' });
    }
  }

  return (
    <main className="portada">
      <h1>Cuaderno</h1>
      {embebida ? (
        <p>Inicia sesión en espacio para abrir tu cuaderno.</p>
      ) : (
        <>
          <p>Un cuaderno por día: tareas, texto, imágenes, sonidos y videos, guardados en tu propio Solid Pod, en <code>Documentos/Cuaderno/</code>.</p>
          <form className="formulario" onSubmit={enviar}>
            <label htmlFor="conectar-entrada">Tu WebID o proveedor de identidad</label>
            <input id="conectar-entrada" type="text" inputMode="url" spellCheck="false" required value={entrada} onChange={(e) => setEntrada(e.target.value)} />
            {estado.error && <p className="error" role="alert">{estado.error}</p>}
            <button type="submit" className="boton primario" disabled={estado.enviando}>
              {estado.enviando ? 'Conectando…' : 'Conectar con mi pod'}
            </button>
          </form>
        </>
      )}
    </main>
  );
}
