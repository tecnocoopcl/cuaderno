import {
  login,
  logout,
  handleIncomingRedirect,
  getDefaultSession,
  fetch as solidFetch,
} from '@inrupt/solid-client-authn-browser';
import { getPodUrlAll, getSolidDataset, getThing, getUrlAll } from '@inrupt/solid-client';

// Dos formas de tener sesión, como Notas y Por Hacer:
//
// - **Suelta** (cuaderno.tecnocooperativa.cl): sesión Solid propia con
//   solid-client-authn-browser.
// - **Dentro de espacio**: el escritorio presta la sesión del socio y un
//   fetch acotado a lo que declara el manifiesto: <pod>/Documentos/Cuaderno/.
//   main.jsx deja la conexión en window.__espacio.

export const PROVEEDOR_POR_DEFECTO = 'https://pods.tecnocooperativa.cl';

const SOLID_OIDC_ISSUER = 'http://www.w3.org/ns/solid/terms#oidcIssuer';
const VOLVER_KEY = 'cuaderno-volver-a';

// Convención de carpetas de espacio (ADR-016/017): el cuaderno es un
// documento del socio y se ve en Archivos (y se abre en Notas).
export const CARPETA = 'Documentos/Cuaderno/';

const espacio = () => window.__espacio ?? null;

export const enEspacio = () => Boolean(espacio());

export const podFetch = (...args) => (espacio() ? espacio().fetch(...args) : solidFetch(...args));

export function sesionActual() {
  if (espacio()) {
    const webId = espacio().session?.webId ?? null;
    return { conectada: Boolean(webId), webId, embebida: true };
  }
  const { info } = getDefaultSession();
  return { conectada: info.isLoggedIn, webId: info.isLoggedIn ? info.webId : null, embebida: false };
}

// Avisos breves: dentro de espacio los muestra el shell; suelta, el
// componente Avisos de la app (escucha este evento).
export function avisar(message, tone = 'info') {
  if (espacio()) return espacio().ui.notify({ message, tone }).catch(() => {});
  window.dispatchEvent(new CustomEvent('cuaderno:aviso', { detail: { message, tone } }));
}

// window.confirm no funciona en el iframe de espacio (no tiene allow-modals).
export async function confirmar(message, { title, confirmLabel = 'Borrar', danger = true } = {}) {
  if (espacio()) return Boolean(await espacio().ui.confirm({ title, message, confirmLabel, danger }));
  return window.confirm(message);
}

// Lo que la app tiene abierto: espacio lo vigila en el pod y avisa al cambiar.
export function vigilarEnPod(urls) {
  espacio()?.espejo?.vigilar(urls).catch(() => {});
}

// `pod-changed`: URLs del pod que cambiaron (por espacio, Claude u otro equipo).
export function alCambiarPod(fn) {
  return espacio()?.on('pod-changed', ({ urls }) => fn(urls)) ?? (() => {});
}

export async function iniciarSesion() {
  if (espacio()) return sesionActual();
  try {
    await handleIncomingRedirect({
      restorePreviousSession: true,
      onSessionRestore: (url) => volverA(new URL(url).pathname),
    });
  } catch (err) {
    console.warn(`No se pudo restaurar la sesión Solid: ${err.message}`);
  }
  const pendiente = sessionStorage.getItem(VOLVER_KEY);
  if (pendiente) {
    sessionStorage.removeItem(VOLVER_KEY);
    volverA(pendiente);
  }
  return sesionActual();
}

function volverA(pathname) {
  if (pathname && pathname !== window.location.pathname) window.history.replaceState(null, '', pathname);
}

// Acepta un WebID (https://…/profile/card#me) o la URL del proveedor.
export async function resolverProveedor(entrada) {
  const valor = entrada.trim();
  const url = new URL(valor.includes('://') ? valor : `https://${valor}`);
  if (!url.hash) return url.origin;
  const perfil = await getSolidDataset(url.href);
  const yo = getThing(perfil, url.href);
  const [proveedor] = yo ? getUrlAll(yo, SOLID_OIDC_ISSUER) : [];
  if (!proveedor) throw new Error('Ese WebID no declara un proveedor de identidad (solid:oidcIssuer).');
  return proveedor;
}

export async function conectar(oidcIssuer) {
  sessionStorage.setItem(VOLVER_KEY, window.location.pathname);
  await login({ oidcIssuer, redirectUrl: `${window.location.origin}/`, clientName: 'Cuaderno' });
}

export async function desconectar() {
  await logout();
}

/** La carpeta del cuaderno en el pod: <pod>/Documentos/Cuaderno/. */
export async function resolverRaiz(webId) {
  if (espacio()) return conBarra(espacio().paths.app());
  // El perfil se lee aquí y se le pasa ya leído (ver la nota en Notas:
  // getPodUrlAll con el fetch de cross-fetch revienta en el navegador).
  const webIdProfile = await getSolidDataset(webId, { fetch: solidFetch });
  const [pod] = await getPodUrlAll(webId, { fetch: solidFetch, webIdProfile });
  if (!pod) throw new Error(`El perfil ${webId} no declara pim:storage; no se sabe dónde está tu pod.`);
  return conBarra(pod) + CARPETA;
}

const conBarra = (url) => (url.endsWith('/') ? url : `${url}/`);
