// Una página del cuaderno es un día (Documentos/Cuaderno/AAAA-MM-DD.md) o una
// página suelta con nombre (Documentos/Cuaderno/Ideas.md): un archivo Markdown
// que se lee igual en Notas, Escribir o cualquier editor. La app nombra cada
// página por su «id»: la fecha o el nombre. La app lo ve como una lista de bloques; cada bloque es un
// ítem de lista:
//
//   # Jueves 17 de diciembre de 2026
//
//   - [ ] 09:10 Cargar la grabadora
//   - [x] Pedir permiso a las locatarias
//   - 11:42 ![Puesto de flores](medios/2026-12-17/114200-imagen.jpg)
//   - 12:05 ![](medios/2026-12-17/120500-sonido.webm)
//   - Pregones superpuestos; volver el viernes.
//     Una segunda línea va con dos espacios.
//
// Lo que no es un ítem de lista (párrafos escritos en otro editor) se
// conserva tal cual como bloque «libre», para no perder nada al reescribir.
// El título se regenera desde la fecha o el nombre.

const EXT_IMAGEN = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'heic', 'heif', 'svg'];
const EXT_SONIDO = ['mp3', 'm4a', 'wav', 'ogg', 'oga', 'opus', 'flac', 'aac'];
const EXT_VIDEO = ['mp4', 'mov', 'm4v', 'mkv'];

let contador = 0;
export const nuevoId = () => `b${Date.now().toString(36)}${(contador++).toString(36)}`;

/** Tipo de medio según la ruta. Un .webm es video si su nombre lo dice; si no, sonido. */
export function tipoDeMedio(ruta) {
  const nombre = decodeURIComponent(ruta.split('/').pop() ?? '').toLowerCase();
  const ext = nombre.includes('.') ? nombre.split('.').pop() : '';
  if (EXT_IMAGEN.includes(ext)) return 'imagen';
  if (EXT_SONIDO.includes(ext)) return 'sonido';
  if (EXT_VIDEO.includes(ext)) return 'video';
  if (ext === 'webm') return nombre.includes('video') ? 'video' : 'sonido';
  return null;
}

export const esMedio = (b) => b.tipo === 'imagen' || b.tipo === 'sonido' || b.tipo === 'video';

const RE_TAREA = /^\[( |x|X)\]\s+/;
const RE_HORA = /^(\d{1,2}:\d{2})\s+/;
const RE_MEDIO = /^!\[((?:\\.|[^\]\\])*)\]\(<?([^)>]+)>?\)$/;

function bloqueDeItem(contenido) {
  let resto = contenido;
  let tarea = null;
  const t = resto.match(RE_TAREA);
  if (t) {
    tarea = t[1] !== ' ';
    resto = resto.slice(t[0].length);
  } else if (/^\[( |x|X)\]$/.test(resto)) {
    return { id: nuevoId(), tipo: 'tarea', hecha: resto[1] !== ' ', hora: null, texto: '' };
  }
  let hora = null;
  const h = resto.match(RE_HORA);
  if (h) {
    hora = h[1].padStart(5, '0');
    resto = resto.slice(h[0].length);
  }
  if (tarea !== null) return { id: nuevoId(), tipo: 'tarea', hecha: tarea, hora, texto: resto };
  const m = resto.match(RE_MEDIO);
  if (m && tipoDeMedio(m[2])) {
    return { id: nuevoId(), tipo: tipoDeMedio(m[2]), hora, texto: m[1].replace(/\\(.)/g, '$1'), ruta: m[2].trim() };
  }
  return { id: nuevoId(), tipo: 'texto', hora, texto: resto };
}

/** Markdown de un día → bloques. */
export function leerPagina(markdown) {
  const lineas = (markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const bloques = [];
  let item = null; // líneas del ítem de lista en curso
  let libre = null; // líneas de un párrafo que no es lista

  const cerrarItem = () => {
    if (item) bloques.push(bloqueDeItem(item.join('\n')));
    item = null;
  };
  const cerrarLibre = () => {
    if (libre) bloques.push({ id: nuevoId(), tipo: 'libre', hora: null, texto: libre.join('\n') });
    libre = null;
  };

  let i = 0;
  while (i < lineas.length && lineas[i].trim() === '') i++;
  if (i < lineas.length && /^#\s/.test(lineas[i])) i++; // el título se regenera

  for (; i < lineas.length; i++) {
    const linea = lineas[i];
    const li = linea.match(/^[-*]\s(.*)$/) ?? (linea === '-' ? [linea, ''] : null);
    if (li) {
      cerrarLibre();
      cerrarItem();
      item = [li[1]];
    } else if (item && /^( {2,}|\t)/.test(linea)) {
      item.push(linea.replace(/^( {2}|\t)/, ''));
    } else if (linea.trim() === '') {
      cerrarItem();
      cerrarLibre();
    } else {
      cerrarItem();
      (libre ??= []).push(linea);
    }
  }
  cerrarItem();
  cerrarLibre();
  return bloques;
}

const escaparAlt = (s) => s.replace(/[\\\]]/g, '\\$&').replace(/\n/g, ' ');

function lineaDeItem(b) {
  const hora = b.hora ? `${b.hora} ` : '';
  if (esMedio(b)) return `${hora}![${escaparAlt(b.texto ?? '')}](${b.ruta})`;
  const texto = b.texto ?? '';
  if (b.tipo === 'tarea') return `[${b.hecha ? 'x' : ' '}] ${hora}${texto}`.trimEnd();
  return `${hora}${texto}`;
}

/** Bloques → Markdown de la página (un día o una página suelta). */
export function escribirPagina(id, bloques) {
  const partes = [`# ${tituloDe(id)}`];
  let lista = [];
  const cerrarLista = () => {
    if (lista.length) partes.push(lista.join('\n'));
    lista = [];
  };
  for (const b of bloques) {
    if (b.tipo === 'libre') {
      cerrarLista();
      if (b.texto.trim()) partes.push(b.texto);
      continue;
    }
    const [primera, ...resto] = lineaDeItem(b).split('\n');
    lista.push([`- ${primera}`.trimEnd(), ...resto.map((l) => (l ? `  ${l}` : ''))].join('\n'));
  }
  cerrarLista();
  return `${partes.join('\n\n')}\n`;
}

/** Etiquetas #así de un texto, sin repetir y en minúsculas. */
export function etiquetas(texto) {
  const vistas = new Set();
  for (const m of (texto ?? '').matchAll(/(^|[\s(])#([\p{L}\p{N}_-]+)/gu)) vistas.add(m[2].toLowerCase());
  return [...vistas];
}

// --- Fechas: siempre en la hora local de la persona ---

const dos = (n) => String(n).padStart(2, '0');

export const fechaDe = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const hoy = () => fechaDe(new Date());
export const horaDe = (d) => `${dos(d.getHours())}:${dos(d.getMinutes())}`;
export const esFecha = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '');

export function aFecha(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function sumarDias(fecha, n) {
  const d = aFecha(fecha);
  d.setDate(d.getDate() + n);
  return fechaDe(d);
}

const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** «Jueves 17 de diciembre de 2026» (por partes: Intl le pone una coma tras el día). */
export function tituloDia(fecha) {
  const d = aFecha(fecha);
  const semana = d.toLocaleDateString('es-CL', { weekday: 'long' });
  const mes = d.toLocaleDateString('es-CL', { month: 'long' });
  return mayuscula(`${semana} ${d.getDate()} de ${mes} de ${d.getFullYear()}`);
}

/** «Mié 17» para la lista lateral. */
export function etiquetaCorta(fecha) {
  const d = aFecha(fecha);
  const dia = d.toLocaleDateString('es-CL', { weekday: 'short' }).replace('.', '');
  return `${mayuscula(dia)} ${d.getDate()}`;
}

// --- Páginas sueltas: nombradas, sin fecha ---

export const esSuelta = (id) => typeof id === 'string' && id !== '' && !esFecha(id);

/**
 * El nombre de una página suelta, listo para ser su archivo, o null si no
 * sirve: vacío, con barras, con forma de fecha o empezando con punto.
 */
export function nombreDePagina(entrada) {
  const nombre = String(entrada ?? '').replace(/\s+/g, ' ').trim();
  if (!nombre || nombre.length > 80 || /[/\\]/.test(nombre) || nombre.startsWith('.') || esFecha(nombre)) return null;
  return nombre;
}

/** Título de una página: la fecha larga o el nombre. */
export const tituloDe = (id) => (esFecha(id) ? tituloDia(id) : id);

/** Etiqueta corta para listas: «Mié 17» o el nombre. */
export const etiquetaDe = (id) => (esFecha(id) ? etiquetaCorta(id) : id);

/** Carpeta de medios de una página: la fecha, o el nombre sin espacios ni tildes. */
export function carpetaMedios(id) {
  if (esFecha(id)) return id;
  const slug = id.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `pagina-${slug || 'sin-nombre'}`;
}

export function mesDe(fecha) {
  return mayuscula(aFecha(fecha).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }));
}

/**
 * Ruta (relativa a Cuaderno/) para un medio nuevo del día:
 * medios/2026-12-17/120500-sonido.webm. El tipo va en el nombre porque un
 * .webm puede ser sonido o video.
 */
export function rutaMedio(id, fechaHora, tipo, ext) {
  const hhmmss = `${dos(fechaHora.getHours())}${dos(fechaHora.getMinutes())}${dos(fechaHora.getSeconds())}`;
  // En una página suelta el día también va en el nombre: no tiene fecha propia.
  const prefijo = esFecha(id) ? '' : `${fechaDe(fechaHora).replaceAll('-', '')}-`;
  return `medios/${carpetaMedios(id)}/${prefijo}${hhmmss}-${tipo}.${ext}`;
}

/** Extensión para un tipo MIME (o el nombre del archivo, si lo trae). */
export function extensionPara(mime, nombre = '') {
  const deNombre = nombre.includes('.') ? nombre.split('.').pop().toLowerCase() : '';
  if (deNombre && /^[a-z0-9]{2,5}$/.test(deNombre)) return deNombre;
  const tipo = (mime ?? '').split(';')[0].trim();
  const conocidas = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/heic': 'heic',
    'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/wav': 'wav',
    'video/webm': 'webm', 'video/mp4': 'mp4', 'video/quicktime': 'mov',
  };
  return conocidas[tipo] ?? 'bin';
}
