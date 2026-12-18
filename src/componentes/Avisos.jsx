import { useEffect, useState } from 'react';

// Avisos de la app suelta. Dentro de espacio los muestra el shell.
export function Avisos() {
  const [avisos, setAvisos] = useState([]);
  useEffect(() => {
    const alAvisar = (e) => {
      const id = Math.random();
      setAvisos((a) => [...a, { id, ...e.detail }]);
      setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 5000);
    };
    window.addEventListener('cuaderno:aviso', alAvisar);
    return () => window.removeEventListener('cuaderno:aviso', alAvisar);
  }, []);
  return (
    <div className="avisos" role="status" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id} className={`aviso aviso--${a.tone}`}>{a.message}</div>
      ))}
    </div>
  );
}
