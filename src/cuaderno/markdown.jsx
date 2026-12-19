// Markdown de un bloque, a elementos de React. Lo justo para escribir ideas:
// títulos, listas, citas, código, negritas, cursivas, enlaces y #etiquetas.
// Se arman elementos (nunca HTML crudo), así que el texto no puede inyectar
// nada; los enlaces solo van a http(s) y mailto.

const RE_ETIQUETA = /(^|[\s(])(#[\p{L}\p{N}_-]+)/u;

const ENLACE_SEGURO = /^(https?:\/\/|mailto:)/i;

// Inline, en orden de prioridad. Cada uno: [patrón, (match, key) => nodo].
const INLINE = [
  [/`([^`\n]+)`/, (m, k) => <code key={k}>{m[1]}</code>],
  [
    /\[([^\]\n]+)\]\(<?([^)\s>]+)>?\)/,
    (m, k) =>
      ENLACE_SEGURO.test(m[2]) ? (
        <Enlace key={k} href={m[2]}>{inline(m[1], `${k}.`)}</Enlace>
      ) : (
        m[0]
      ),
  ],
  [/\*\*([^*\n]+)\*\*/, (m, k) => <strong key={k}>{inline(m[1], `${k}.`)}</strong>],
  [/__([^_\n]+)__/, (m, k) => <strong key={k}>{inline(m[1], `${k}.`)}</strong>],
  [/(?<![\p{L}\p{N}*])\*([^*\n]+)\*(?![\p{L}\p{N}*])/u, (m, k) => <em key={k}>{inline(m[1], `${k}.`)}</em>],
  [/(?<![\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/u, (m, k) => <em key={k}>{inline(m[1], `${k}.`)}</em>],
  [/~~([^~\n]+)~~/, (m, k) => <del key={k}>{inline(m[1], `${k}.`)}</del>],
  [/<?(https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"])>?/, (m, k) => <Enlace key={k} href={m[1]}>{m[1]}</Enlace>],
  [RE_ETIQUETA, (m, k) => [m[1], <span key={k} className="etiqueta">{m[2]}</span>]],
];

function Enlace({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
      {children}
    </a>
  );
}

/** Texto de una línea → nodos, buscando siempre el formato que aparece primero. */
export function inline(texto, clave = '') {
  const nodos = [];
  let resto = texto;
  let n = 0;
  while (resto) {
    let mejor = null;
    for (const [re, hacer] of INLINE) {
      const m = resto.match(re);
      if (m && (mejor === null || m.index < mejor.m.index)) mejor = { m, hacer };
    }
    if (!mejor) {
      nodos.push(resto);
      break;
    }
    const { m, hacer } = mejor;
    if (m.index > 0) nodos.push(resto.slice(0, m.index));
    nodos.push(hacer(m, `${clave}${n++}`));
    resto = resto.slice(m.index + m[0].length);
  }
  return nodos.flat();
}

const RE_TITULO = /^(#{1,6})\s+(.*)$/;
const RE_UL = /^\s*[-*+]\s+(.*)$/;
const RE_OL = /^\s*\d+[.)]\s+(.*)$/;
const RE_CITA = /^>\s?(.*)$/;
const RE_CASILLA = /^\[( |x|X)\]\s+/;

function itemDeLista(texto, k) {
  const c = texto.match(RE_CASILLA);
  if (!c) return <li key={k}>{inline(texto, `${k}.`)}</li>;
  return (
    <li key={k} className="md-casilla">
      <span aria-hidden="true">{c[1] === ' ' ? '☐' : '☑'}</span> {inline(texto.slice(c[0].length), `${k}.`)}
    </li>
  );
}

/** Texto de un bloque (puede tener varias líneas) → nodos de bloque. */
export function Markdown({ texto }) {
  const lineas = (texto ?? '').split('\n');
  const salida = [];
  let parrafo = [];
  const cerrarParrafo = () => {
    if (!parrafo.length) return;
    const k = `p${salida.length}`;
    salida.push(
      <p key={k} className="md-parrafo">
        {parrafo.flatMap((l, i) => (i ? [<br key={`${k}br${i}`} />, ...inline(l, `${k}.${i}.`)] : inline(l, `${k}.${i}.`)))}
      </p>
    );
    parrafo = [];
  };

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    const k = `b${salida.length}`;
    if (linea.startsWith('```')) {
      cerrarParrafo();
      const codigo = [];
      for (i++; i < lineas.length && !lineas[i].startsWith('```'); i++) codigo.push(lineas[i]);
      salida.push(<pre key={k} className="md-codigo"><code>{codigo.join('\n')}</code></pre>);
      continue;
    }
    const t = linea.match(RE_TITULO);
    if (t) {
      cerrarParrafo();
      const nivel = Math.min(t[1].length, 3);
      const Etiqueta = `h${nivel + 2}`;
      salida.push(<Etiqueta key={k} className={`md-titulo md-titulo--${nivel}`}>{inline(t[2], `${k}.`)}</Etiqueta>);
      continue;
    }
    for (const [re, Lista] of [[RE_UL, 'ul'], [RE_OL, 'ol']]) {
      if (!re.test(linea)) continue;
      cerrarParrafo();
      const items = [];
      while (i < lineas.length && re.test(lineas[i])) items.push(lineas[i++].match(re)[1]);
      i--;
      salida.push(<Lista key={k} className="md-lista">{items.map((it, j) => itemDeLista(it, `${k}.${j}`))}</Lista>);
      break;
    }
    if (salida.at(-1)?.key === k) continue;
    if (RE_CITA.test(linea)) {
      cerrarParrafo();
      const citas = [];
      while (i < lineas.length && RE_CITA.test(lineas[i])) citas.push(lineas[i++].match(RE_CITA)[1]);
      i--;
      salida.push(<blockquote key={k} className="md-cita"><Markdown texto={citas.join('\n')} /></blockquote>);
      continue;
    }
    if (linea.trim() === '') {
      cerrarParrafo();
      continue;
    }
    parrafo.push(linea);
  }
  cerrarParrafo();
  return salida;
}
