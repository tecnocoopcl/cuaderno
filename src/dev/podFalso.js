// Solo en desarrollo (npm run dev, con ?pod=falso en la URL): un pod en
// memoria que imita la conexión de espacio, para probar la interfaz sin
// sesión. No entra en la build: main.jsx lo importa bajo import.meta.env.DEV.

const BASE = 'https://pod.falso/prueba/Documentos/Cuaderno/';
const recursos = new Map(); // url → { cuerpo: Blob, tipo, etag }
let version = 0;

function poner(url, cuerpo, tipo) {
  recursos.set(url, { cuerpo: cuerpo instanceof Blob ? cuerpo : new Blob([cuerpo], { type: tipo }), tipo, etag: `"v${++version}"` });
}

// Un día de ejemplo, para ver la página con contenido.
const ayer = new Date(Date.now() - 864e5);
const f = `${ayer.getFullYear()}-${String(ayer.getMonth() + 1).padStart(2, '0')}-${String(ayer.getDate()).padStart(2, '0')}`;
poner(`${BASE}${f}.md`, `# Ayer\n\n- [ ] Cargar la grabadora\n- [x] Pedir permiso a las locatarias\n- 11:40 Llegada al mercado. #terreno\n- [ ] Transcribir el audio del puesto 14\n`, 'text/markdown');

function contenedor(url) {
  const hijos = new Set();
  for (const u of recursos.keys()) {
    if (!u.startsWith(url) || u === url) continue;
    const resto = u.slice(url.length);
    const i = resto.indexOf('/');
    hijos.add(url + (i === -1 ? resto : resto.slice(0, i + 1)));
  }
  if (!hijos.size && url !== BASE) return null;
  const turtle = `@prefix ldp: <http://www.w3.org/ns/ldp#>.\n<${url}> a ldp:Container, ldp:BasicContainer${hijos.size ? `; ldp:contains ${[...hijos].map((h) => `<${h}>`).join(', ')}` : ''}.\n`;
  return new Response(turtle, { status: 200, headers: { 'Content-Type': 'text/turtle' } });
}

// solid-client resuelve el Turtle contra response.url, que un Response hecho
// a mano trae vacío (la SDK de espacio lo fija igual).
async function fetchFalso(input, init = {}) {
  const url = typeof input === 'string' ? input : input.url;
  const res = await responder(input, init);
  Object.defineProperty(res, 'url', { value: url });
  return res;
}

async function responder(input, init = {}) {
  const url = typeof input === 'string' ? input : input.url;
  const metodo = (init.method ?? 'GET').toUpperCase();
  const h = new Headers(init.headers);
  await new Promise((r) => setTimeout(r, 60));
  const actual = recursos.get(url);
  if (url.endsWith('/') && (metodo === 'GET' || metodo === 'HEAD')) return contenedor(url) ?? new Response('', { status: 404 });
  if (metodo === 'GET' || metodo === 'HEAD') {
    if (!actual) return new Response('', { status: 404 });
    return new Response(metodo === 'HEAD' ? null : actual.cuerpo, { status: 200, headers: { 'Content-Type': actual.tipo, ETag: actual.etag } });
  }
  if (metodo === 'PUT') {
    if (h.get('If-None-Match') === '*' && actual) return new Response('', { status: 412 });
    if (h.get('If-Match') && h.get('If-Match') !== actual?.etag) return new Response('', { status: 412 });
    poner(url, init.body ?? '', h.get('Content-Type') ?? 'application/octet-stream');
    return new Response(null, { status: actual ? 205 : 201, headers: { ETag: recursos.get(url).etag } });
  }
  if (metodo === 'DELETE') {
    recursos.delete(url);
    return new Response(null, { status: actual ? 205 : 404 });
  }
  return new Response('', { status: 405 });
}

export const espacioFalso = {
  session: { webId: 'https://pod.falso/prueba/profile/card#me' },
  paths: { app: () => BASE, storage: 'https://pod.falso/prueba/' },
  fetch: fetchFalso,
  ui: {
    notify: async ({ message, tone }) => window.dispatchEvent(new CustomEvent('cuaderno:aviso', { detail: { message, tone } })),
    confirm: async ({ message }) => window.confirm(message),
  },
  on: () => () => {},
};
