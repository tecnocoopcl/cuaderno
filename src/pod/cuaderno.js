import { getContainedResourceUrlAll, getSolidDataset } from '@inrupt/solid-client';
import { alCambiarPod, podFetch, vigilarEnPod } from './solid';
import { esFecha } from '../cuaderno/pagina';

// El cuaderno en el pod: Documentos/Cuaderno/ con un AAAA-MM-DD.md por día y
// los medios en medios/AAAA-MM-DD/. La app trabaja con fechas y rutas
// relativas; las URLs del pod solo aparecen aquí.

// Lecturas siempre al servidor: los contenedores del pod no mandan
// Cache-Control y el navegador puede reusar un listado viejo. La cabecera es
// para el fetch del shell de espacio, que no reenvía la opción `cache`.
function fetchFresco(input, init = {}) {
  const headers = new Headers(init.headers);
  headers.set('Cache-Control', 'no-cache');
  return podFetch(input, { ...init, headers, cache: 'no-store' });
}

// Cloudflare debilita el ETag al comprimir (W/"…") y CSS rechaza If-Match débil.
export const etagFuerte = (etag) => (etag ? etag.replace(/^W\//, '') : etag);

export class ConflictoPod extends Error {
  constructor() {
    super('La página cambió en el pod desde la última lectura.');
    this.name = 'ConflictoPod';
  }
}

export function crearCuaderno(raiz) {
  const base = raiz.endsWith('/') ? raiz : `${raiz}/`;
  const url = (ruta) => base + ruta.split('/').map(encodeURIComponent).join('/');
  const urlDia = (fecha) => url(`${fecha}.md`);

  /** Fechas con página, de la más nueva a la más vieja. */
  async function listarDias() {
    try {
      const dataset = await getSolidDataset(base, { fetch: fetchFresco });
      return getContainedResourceUrlAll(dataset)
        .map((u) => decodeURIComponent(u.slice(base.length)))
        .filter((n) => n.endsWith('.md') && esFecha(n.slice(0, -3)))
        .map((n) => n.slice(0, -3))
        .sort()
        .reverse();
    } catch (err) {
      // La carpeta todavía no existe: se crea con la primera página.
      if (err?.statusCode === 404 || err?.response?.status === 404 || /404/.test(err?.message)) return [];
      throw err;
    }
  }

  /** { texto, etag } o null si el día no tiene página. */
  async function leerDia(fecha) {
    const res = await fetchFresco(urlDia(fecha), { headers: { Accept: 'text/markdown, text/plain, */*' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`La página del ${fecha} respondió ${res.status}`);
    return { texto: await res.text(), etag: etagFuerte(res.headers.get('ETag')) };
  }

  /**
   * Escritura condicional: con el ETag de la última lectura, o exigiendo que
   * no exista si es nueva. Así otro equipo no se pisa en silencio. Devuelve
   * el ETag nuevo.
   */
  async function guardarDia(fecha, texto, { etag = null, forzar = false } = {}) {
    const condicion = forzar ? {} : etag ? { 'If-Match': etagFuerte(etag) } : { 'If-None-Match': '*' };
    const res = await podFetch(urlDia(fecha), {
      method: 'PUT',
      headers: { 'Content-Type': 'text/markdown', ...condicion },
      body: texto,
    });
    if (res.status === 412) throw new ConflictoPod();
    if (!res.ok) throw new Error(`No se pudo guardar el ${fecha} (${res.status})`);
    const nuevo = res.headers.get('ETag');
    if (nuevo) return etagFuerte(nuevo);
    const head = await fetchFresco(urlDia(fecha), { method: 'HEAD' });
    return etagFuerte(head.headers.get('ETag'));
  }

  /** Sube un medio nuevo; nunca reemplaza uno que ya existe. */
  async function subirMedio(ruta, blob) {
    const res = await podFetch(url(ruta), {
      method: 'PUT',
      headers: { 'Content-Type': blob.type || 'application/octet-stream', 'If-None-Match': '*' },
      body: blob,
    });
    if (!res.ok) throw new Error(`No se pudo subir el archivo (${res.status})`);
  }

  async function borrarMedio(ruta) {
    const res = await podFetch(url(ruta), { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`No se pudo borrar el archivo (${res.status})`);
  }

  // Los medios se leen con la sesión y se muestran como blob: una URL del pod
  // en `src` no lleva la sesión. Se recuerdan mientras la app está abierta.
  const enMemoria = new Map();
  function leerMedio(ruta) {
    if (!enMemoria.has(ruta)) {
      const promesa = podFetch(url(ruta)).then(async (res) => {
        if (!res.ok) throw new Error(`No se pudo leer el archivo (${res.status})`);
        return URL.createObjectURL(await res.blob());
      });
      promesa.catch(() => enMemoria.delete(ruta));
      enMemoria.set(ruta, promesa);
    }
    return enMemoria.get(ruta);
  }
  /** Un medio recién subido ya está en memoria: no hace falta bajarlo. */
  function recordarMedio(ruta, blob) {
    enMemoria.set(ruta, Promise.resolve(URL.createObjectURL(blob)));
  }

  function vigilar(fechas) {
    vigilarEnPod([base, ...fechas.map(urlDia)]);
  }

  /** fn(fechas): días cuya página cambió en el pod. */
  function alCambiar(fn) {
    return alCambiarPod((urls) => {
      const fechas = urls
        .filter((u) => u.startsWith(base))
        .map((u) => decodeURIComponent(u.slice(base.length)))
        .filter((n) => n.endsWith('.md'))
        .map((n) => n.slice(0, -3));
      if (fechas.length) fn(fechas);
    });
  }

  return { base, url, listarDias, leerDia, guardarDia, subirMedio, borrarMedio, leerMedio, recordarMedio, vigilar, alCambiar };
}
