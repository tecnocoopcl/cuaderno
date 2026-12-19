import { useEffect, useRef, useState } from 'react';
import { esFecha, esMedio, etiquetas, extensionPara, horaDe, hoy, nuevoId, rutaMedio, sumarDias, tipoDeMedio, tituloDe } from '../cuaderno/pagina';
import { useDia } from '../cuaderno/useDia';
import { avisar, confirmar } from '../pod/solid';
import { hrefDia, Link } from '../ruta';
import { Bloque } from './Bloque';
import { Grabadora } from './Grabadora';
import { Icono } from './Icono';

const ACEPTA = 'image/*,audio/*,video/*';
const NOMBRE_TIPO = { imagen: 'la foto', sonido: 'el sonido', video: 'el video' };

/** Tipo de medio de un archivo elegido o soltado. */
function tipoDeArchivo(archivo) {
  const mime = archivo.type.split('/')[0];
  if (mime === 'image') return 'imagen';
  if (mime === 'audio') return 'sonido';
  if (mime === 'video') return 'video';
  return tipoDeMedio(archivo.name);
}

/** Un día o una página suelta: `id` es la fecha o el nombre. */
export function Pagina({ cuaderno, id, indice }) {
  const fecha = id;
  const esDia = esFecha(id);
  const dia = useDia(cuaderno, fecha, { alCrear: indice.agregarDia });
  const { bloques, cambiar } = dia;
  const [grabando, setGrabando] = useState(null); // 'imagen' | 'sonido' | 'video'
  const [subiendo, setSubiendo] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);
  const esHoy = fecha === hoy();
  const { actualizar } = indice;

  // El índice (lateral, Pendientes, Hoja) sigue a la página abierta.
  useEffect(() => {
    if (!dia.cargando && !dia.error) actualizar(fecha, bloques);
  }, [actualizar, fecha, bloques, dia.cargando, dia.error]);

  // Solo los días de hoy anotan la hora: en un día pasado sería la de ahora,
  // y una página suelta no es de ningún día.
  const horaNueva = () => (esHoy ? horaDe(new Date()) : null);

  const agregar = (bloque) => cambiar((bs) => [...bs, { id: nuevoId(), ...bloque }]);

  async function agregarMedio(blob, tipo, nombre = '') {
    const ahora = new Date();
    const ruta = rutaMedio(fecha, ahora, tipo, extensionPara(blob.type, nombre));
    setSubiendo((n) => n + 1);
    try {
      await cuaderno.subirMedio(ruta, blob);
      cuaderno.recordarMedio(ruta, blob);
      // El bloque entra recién con el archivo arriba: la página nunca nombra
      // un archivo que no está en el pod.
      agregar({ tipo, ruta, texto: '', hora: esHoy ? horaDe(ahora) : null });
    } catch (err) {
      avisar(`No se pudo guardar ${NOMBRE_TIPO[tipo]}: ${err.message}`, 'error');
    } finally {
      setSubiendo((n) => n - 1);
    }
  }

  async function agregarArchivos(archivos) {
    for (const archivo of archivos) {
      const tipo = tipoDeArchivo(archivo);
      if (!tipo) {
        avisar(`«${archivo.name}» no es una imagen, un sonido ni un video.`, 'error');
        continue;
      }
      // Uno a uno: cada archivo toma su propio segundo en el nombre.
      await agregarMedio(archivo, tipo, archivo.name);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  async function borrar(bloque) {
    if (esMedio(bloque)) {
      const ok = await confirmar(`Se quita ${NOMBRE_TIPO[bloque.tipo]} de la página y se borra el archivo de tu pod. No se puede deshacer.`, {
        title: `Quitar ${NOMBRE_TIPO[bloque.tipo]}`,
        confirmLabel: 'Quitar y borrar',
      });
      if (!ok) return;
      try {
        await cuaderno.borrarMedio(bloque.ruta);
      } catch (err) {
        return avisar(err.message, 'error');
      }
    }
    cambiar((bs) => bs.filter((b) => b.id !== bloque.id));
  }

  const etiquetasDelDia = etiquetas(bloques.map((b) => b.texto).join('\n'));

  return (
    <article
      className={`pagina${arrastrando ? ' pagina--soltar' : ''}`}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        setArrastrando(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setArrastrando(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setArrastrando(false);
        agregarArchivos([...e.dataTransfer.files]);
      }}
    >
      <header className="pagina__cabeza">
        <div className="pagina__navegar">
          {esDia && <Link href={hrefDia(sumarDias(fecha, -1))} className="boton-icono" aria-label="Día anterior"><Icono nombre="anterior" /></Link>}
          {esDia && <Link href={hrefDia(sumarDias(fecha, 1))} className="boton-icono" aria-label="Día siguiente"><Icono nombre="siguiente" /></Link>}
          {!esHoy && <Link href={hrefDia(hoy())} className="boton boton--chico">Hoy</Link>}
        </div>
        <h1 className="pagina__titulo">{tituloDe(fecha)}</h1>
        {etiquetasDelDia.length > 0 && (
          <p className="pagina__etiquetas">{etiquetasDelDia.map((t) => <span key={t} className="etiqueta">#{t}</span>)}</p>
        )}
      </header>

      {dia.error && <p className="error" role="alert">No se pudo leer {esDia ? 'este día' : 'esta página'}: {dia.error}</p>}
      {dia.cargando ? (
        <p className="pagina__vacia">Abriendo…</p>
      ) : (
        <>
          {bloques.length === 0 && (
            <p className="pagina__vacia">
              {!esDia
                ? 'Página en blanco. Escribe ideas en Markdown, anota tareas, pega enlaces o adjunta imágenes, sonidos y videos.'
                : esHoy
                  ? 'Escribe lo que viene, anota una tarea o graba lo que estás oyendo.'
                  : 'Este día está en blanco.'}
            </p>
          )}
          <ul className="bloques">
            {bloques.map((b, i) => (
              <Bloque
                key={b.id}
                bloque={b}
                cuaderno={cuaderno}
                mostrarHora={Boolean(b.hora) && b.hora !== bloques.slice(0, i).findLast((x) => x.hora)?.hora}
                onCambiar={(nuevo) => cambiar((bs) => bs.map((x) => (x.id === b.id ? nuevo : x)))}
                onBorrar={() => borrar(b)}
              />
            ))}
          </ul>
        </>
      )}

      {grabando && (
        <Grabadora
          tipo={grabando}
          onListo={(blob) => {
            const tipo = grabando;
            setGrabando(null);
            agregarMedio(blob, tipo);
          }}
          onCerrar={() => setGrabando(null)}
        />
      )}

      <Captura
        deshabilitada={dia.cargando || Boolean(dia.error)}
        subiendo={subiendo}
        esDia={esDia}
        onTexto={(texto, tarea) => agregar(tarea ? { tipo: 'tarea', hecha: false, hora: null, texto } : { tipo: 'texto', hora: horaNueva(), texto })}
        onGrabar={setGrabando}
        onArchivos={agregarArchivos}
      />
    </article>
  );
}

function Captura({ deshabilitada, subiendo, esDia, onTexto, onGrabar, onArchivos }) {
  const [texto, setTexto] = useState('');
  const [tarea, setTarea] = useState(false);
  const campo = useRef(null);
  const archivo = useRef(null);

  useEffect(() => {
    const el = campo.current;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [texto]);

  function enviar() {
    // «[] algo» o «[ ] algo» también es una tarea, como en Markdown.
    const m = texto.match(/^\[ ?\]\s*/);
    const limpio = (m ? texto.slice(m[0].length) : texto).trim();
    if (!limpio) return;
    onTexto(limpio, tarea || Boolean(m));
    setTexto('');
  }

  return (
    <div className="captura">
      <button type="button" className={`boton-icono${tarea ? ' activo' : ''}`} aria-pressed={tarea} aria-label="Escribir como tarea" title="Escribir como tarea" onClick={() => { setTarea((v) => !v); campo.current.focus(); }}>
        <Icono nombre="tarea" />
      </button>
      <textarea
        ref={campo}
        className="captura__campo"
        rows={1}
        value={texto}
        disabled={deshabilitada}
        aria-label={tarea ? 'Nueva tarea' : esDia ? 'Escribir en el día' : 'Escribir en la página'}
        placeholder={tarea ? 'Nueva tarea' : 'Escribe en Markdown y presiona Enter, o suelta aquí un archivo'}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            enviar();
          }
        }}
      />
      {subiendo > 0 && <span className="captura__estado" role="status">Subiendo…</span>}
      <div className="captura__medios">
        <button type="button" className="boton-icono" disabled={deshabilitada} aria-label="Tomar una foto" title="Tomar una foto" onClick={() => onGrabar('imagen')}><Icono nombre="camara" /></button>
        <button type="button" className="boton-icono" disabled={deshabilitada} aria-label="Grabar sonido" title="Grabar sonido" onClick={() => onGrabar('sonido')}><Icono nombre="microfono" /></button>
        <button type="button" className="boton-icono" disabled={deshabilitada} aria-label="Grabar video" title="Grabar video" onClick={() => onGrabar('video')}><Icono nombre="video" /></button>
        <button type="button" className="boton-icono" disabled={deshabilitada} aria-label="Adjuntar archivos" title="Adjuntar imagen, sonido o video" onClick={() => archivo.current.click()}><Icono nombre="adjuntar" /></button>
        <input
          ref={archivo}
          type="file"
          accept={ACEPTA}
          multiple
          hidden
          onChange={(e) => {
            onArchivos([...e.target.files]);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
