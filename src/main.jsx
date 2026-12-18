import React from 'react';
import ReactDOM from 'react-dom/client';

import './vendor/espacio-sdk/tema.css';
import './cuaderno.css';
import App from './App';
import { iniciarSesion } from './pod/solid';
import { connect } from './vendor/espacio-sdk/index.js';

// Alojada en espacio, el escritorio le presta la sesión del socio y un fetch
// acotado a <pod>/Documentos/Cuaderno/. Fuera de espacio `connect` devuelve
// null y la app usa su propio login.
window.__espacio = await connect().catch(() => null);
// Desarrollo: ?pod=falso usa un pod en memoria (no entra en la build).
if (import.meta.env.DEV && !window.__espacio && new URLSearchParams(location.search).has('pod')) {
  window.__espacio = (await import('./dev/podFalso.js')).espacioFalso;
}
// Si el socio entra o sale en espacio, se recarga para no seguir guardando
// en el pod de otra sesión.
window.__espacio?.on('session-changed', () => window.location.reload());

iniciarSesion().then((sesion) => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App sesion={sesion} />
    </React.StrictMode>
  );
});
