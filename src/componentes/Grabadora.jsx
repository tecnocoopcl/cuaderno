import { useEffect, useRef, useState } from 'react';
import { Icono } from './Icono';

// Captura directa: foto, sonido o video con la cámara y el micrófono del
// equipo. Si el navegador no los da (sin permiso, sin dispositivo, o dentro
// de espacio, que hoy no presta cámara ni micrófono a las mini-apps), queda
// elegir un archivo; en el teléfono, `capture` abre la cámara o la grabadora.

const TITULO = { imagen: 'Tomar una foto', sonido: 'Grabar sonido', video: 'Grabar video' };
const ACEPTA = { imagen: 'image/*', sonido: 'audio/*', video: 'video/*' };

function formatoGrabacion(tipo) {
  const candidatos = tipo === 'sonido'
    ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
    : ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'];
  return candidatos.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ?? '';
}

const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Grabadora({ tipo, onListo, onCerrar }) {
  const [estado, setEstado] = useState('pidiendo'); // pidiendo | listo | grabando | revisar | sin-acceso
  const [segundos, setSegundos] = useState(0);
  const [resultado, setResultado] = useState(null); // { blob, url }
  const [motivo, setMotivo] = useState('');
  const flujo = useRef(null);
  const grabador = useRef(null);
  const vista = useRef(null);
  const archivo = useRef(null);

  useEffect(() => {
    let vivo = true;
    const pedir = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este navegador no da acceso a la cámara ni al micrófono.');
      return navigator.mediaDevices.getUserMedia(
        tipo === 'sonido' ? { audio: true } : tipo === 'imagen' ? { video: { facingMode: 'environment' } } : { audio: true, video: { facingMode: 'environment' } }
      );
    };
    pedir().then(
      (s) => {
        if (!vivo) return s.getTracks().forEach((t) => t.stop());
        flujo.current = s;
        setEstado('listo');
      },
      (err) => {
        if (!vivo) return;
        setMotivo(err?.name === 'NotAllowedError' ? 'No hay permiso para usar la cámara o el micrófono aquí.' : err.message || 'No se encontró cámara ni micrófono.');
        setEstado('sin-acceso');
      }
    );
    return () => {
      vivo = false;
      flujo.current?.getTracks().forEach((t) => t.stop());
    };
  }, [tipo]);

  // La vista previa de la cámara.
  useEffect(() => {
    if (vista.current && flujo.current && tipo !== 'sonido' && (estado === 'listo' || estado === 'grabando')) {
      vista.current.srcObject = flujo.current;
    }
  }, [estado, tipo]);

  useEffect(() => {
    if (estado !== 'grabando') return;
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [estado]);

  useEffect(() => () => resultado && URL.revokeObjectURL(resultado.url), [resultado]);

  useEffect(() => {
    const alTeclear = (e) => e.key === 'Escape' && estado !== 'grabando' && onCerrar();
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [estado, onCerrar]);

  function tomarFoto() {
    const v = vista.current;
    const lienzo = document.createElement('canvas');
    lienzo.width = v.videoWidth;
    lienzo.height = v.videoHeight;
    lienzo.getContext('2d').drawImage(v, 0, 0);
    // Una foto sacada del lienzo no lleva metadatos (ni lugar ni equipo).
    lienzo.toBlob((blob) => {
      setResultado({ blob, url: URL.createObjectURL(blob) });
      setEstado('revisar');
    }, 'image/jpeg', 0.9);
  }

  function empezar() {
    const mimeType = formatoGrabacion(tipo);
    const partes = [];
    const g = new MediaRecorder(flujo.current, mimeType ? { mimeType } : undefined);
    g.ondataavailable = (e) => e.data.size && partes.push(e.data);
    g.onstop = () => {
      const blob = new Blob(partes, { type: g.mimeType || mimeType || (tipo === 'sonido' ? 'audio/webm' : 'video/webm') });
      setResultado({ blob, url: URL.createObjectURL(blob) });
      setEstado('revisar');
    };
    g.start(1000);
    grabador.current = g;
    setSegundos(0);
    setEstado('grabando');
  }

  const detener = () => grabador.current?.stop();

  function otraVez() {
    setResultado(null);
    setEstado('listo');
  }

  return (
    <section className="grabadora" aria-label={TITULO[tipo]}>
      <header className="grabadora__cabeza">
        <h2>{TITULO[tipo]}</h2>
        <button type="button" className="boton-icono" aria-label="Cerrar" onClick={onCerrar} disabled={estado === 'grabando'}>
          <Icono nombre="cerrar" />
        </button>
      </header>

      {estado === 'pidiendo' && <p className="grabadora__nota">Pidiendo acceso…</p>}

      {estado === 'sin-acceso' && (
        <div className="grabadora__sin-acceso">
          <p>{motivo}</p>
          <p className="grabadora__nota">Puedes elegir un archivo que ya tengas{tipo !== 'imagen' ? ' o grabarlo con otra app' : ''}.</p>
          <button type="button" className="boton primario" onClick={() => archivo.current.click()}>Elegir archivo</button>
          <input
            ref={archivo}
            type="file"
            accept={ACEPTA[tipo]}
            capture={tipo === 'imagen' ? 'environment' : tipo === 'video' ? 'environment' : 'user'}
            hidden
            onChange={(e) => e.target.files[0] && onListo(e.target.files[0])}
          />
        </div>
      )}

      {(estado === 'listo' || estado === 'grabando') && (
        <>
          {tipo !== 'sonido' && <video ref={vista} className="grabadora__vista" autoPlay muted playsInline />}
          {tipo === 'sonido' && (
            <div className={`grabadora__onda${estado === 'grabando' ? ' activa' : ''}`} aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => <span key={i} style={{ animationDelay: `${(i % 6) * 0.12}s` }} />)}
            </div>
          )}
          <div className="grabadora__acciones">
            {tipo === 'imagen' ? (
              <button type="button" className="boton primario" onClick={tomarFoto}>Tomar foto</button>
            ) : estado === 'grabando' ? (
              <>
                <span className="grabadora__reloj" role="timer"><span className="grabadora__rec" aria-hidden="true" /> {reloj(segundos)}</span>
                <button type="button" className="boton primario" onClick={detener}>Detener</button>
              </>
            ) : (
              <button type="button" className="boton primario" onClick={empezar}>Empezar a grabar</button>
            )}
          </div>
        </>
      )}

      {estado === 'revisar' && resultado && (
        <>
          {tipo === 'imagen' && <img className="grabadora__vista" src={resultado.url} alt="Foto recién tomada" />}
          {tipo === 'sonido' && <audio src={resultado.url} controls />}
          {tipo === 'video' && <video className="grabadora__vista" src={resultado.url} controls playsInline />}
          <div className="grabadora__acciones">
            <button type="button" className="boton" onClick={otraVez}>Otra vez</button>
            <button type="button" className="boton primario" onClick={() => onListo(resultado.blob)}>Guardar en el día</button>
          </div>
        </>
      )}
    </section>
  );
}
