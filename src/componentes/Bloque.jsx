import { useEffect, useRef, useState } from 'react';
import { esMedio } from '../cuaderno/pagina';
import { Markdown } from '../cuaderno/markdown';
import { Medio } from './Medio';

const NOMBRE = { imagen: 'imagen', sonido: 'sonido', video: 'video', tarea: 'tarea', texto: 'texto', libre: 'párrafo' };

/** Campo que crece con el texto. Enter guarda, Mayús+Enter salta de línea, Esc cancela. */
export function CampoTexto({ valor, onGuardar, onCancelar, placeholder, etiqueta }) {
  const ref = useRef(null);
  const [texto, setTexto] = useState(valor);
  const hecho = useRef(false);

  useEffect(() => {
    const el = ref.current;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  useEffect(() => {
    const el = ref.current;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [texto]);

  const guardar = () => {
    if (hecho.current) return;
    hecho.current = true;
    onGuardar(texto);
  };

  return (
    <textarea
      ref={ref}
      className="campo-bloque"
      rows={1}
      value={texto}
      placeholder={placeholder}
      aria-label={etiqueta}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={guardar}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault();
          guardar();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          hecho.current = true;
          onCancelar();
        }
      }}
    />
  );
}

export function Bloque({ bloque, mostrarHora, cuaderno, onCambiar, onBorrar }) {
  const [editando, setEditando] = useState(false);
  const medio = esMedio(bloque);

  const guardarTexto = (texto) => {
    setEditando(false);
    if (texto === bloque.texto) return;
    if (!medio && !texto.trim()) return onBorrar();
    onCambiar({ ...bloque, texto });
  };

  const texto = editando ? (
    <CampoTexto
      valor={bloque.texto}
      etiqueta={medio ? 'Epígrafe' : 'Texto'}
      placeholder={medio ? 'Escribe un epígrafe' : ''}
      onGuardar={guardarTexto}
      onCancelar={() => setEditando(false)}
    />
  ) : (
    // No es un <button>: adentro puede haber enlaces, que se abren sin editar.
    <div
      role="button"
      tabIndex={0}
      aria-label={bloque.texto ? undefined : medio ? 'Agregar epígrafe' : 'Editar'}
      className={`bloque__texto${bloque.tipo === 'tarea' && bloque.hecha ? ' hecha' : ''}${medio ? ' bloque__epigrafe' : ''}${!bloque.texto ? ' vacio' : ''}`}
      onClick={(e) => !e.target.closest('a') && setEditando(true)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          setEditando(true);
        }
      }}
    >
      {bloque.texto ? <Markdown texto={bloque.texto} /> : medio ? 'Agregar epígrafe' : ' '}
    </div>
  );

  return (
    <li className={`bloque bloque--${bloque.tipo}`}>
      <span className="bloque__hora">{mostrarHora ? bloque.hora : ''}</span>
      <div className="bloque__cuerpo">
        {bloque.tipo === 'tarea' && (
          <input
            type="checkbox"
            className="bloque__casilla"
            checked={bloque.hecha}
            aria-label={bloque.hecha ? 'Marcar como pendiente' : 'Marcar como hecha'}
            onChange={(e) => onCambiar({ ...bloque, hecha: e.target.checked })}
          />
        )}
        <div className="bloque__contenido">
          {medio && <Medio cuaderno={cuaderno} bloque={bloque} />}
          {texto}
        </div>
      </div>
      <button type="button" className="bloque__quitar" aria-label={`Quitar ${NOMBRE[bloque.tipo]}`} title="Quitar" onClick={onBorrar}>
        ×
      </button>
    </li>
  );
}
