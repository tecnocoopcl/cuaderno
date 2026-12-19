import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carpetaMedios, escribirPagina, esSuelta, etiquetas, leerPagina, nombreDePagina, rutaMedio, tipoDeMedio } from '../src/cuaderno/pagina.js';

const sinId = (bloques) => bloques.map(({ id: _id, ...b }) => b);

const DIA = `# Jueves 17 de diciembre de 2026

- [ ] 09:10 Cargar la grabadora
- [x] Pedir permiso
- 11:42 ![Puesto de flores](medios/2026-12-17/114200-imagen.jpg)
- 12:05 ![](medios/2026-12-17/120500-sonido.webm)
- Pregones superpuestos.
  Volver el viernes. #terreno
- 12:30 ![](medios/2026-12-17/123000-video.webm)
`;

test('lee tareas, medios y texto con hora', () => {
  assert.deepEqual(sinId(leerPagina(DIA)), [
    { tipo: 'tarea', hecha: false, hora: '09:10', texto: 'Cargar la grabadora' },
    { tipo: 'tarea', hecha: true, hora: null, texto: 'Pedir permiso' },
    { tipo: 'imagen', hora: '11:42', texto: 'Puesto de flores', ruta: 'medios/2026-12-17/114200-imagen.jpg' },
    { tipo: 'sonido', hora: '12:05', texto: '', ruta: 'medios/2026-12-17/120500-sonido.webm' },
    { tipo: 'texto', hora: null, texto: 'Pregones superpuestos.\nVolver el viernes. #terreno' },
    { tipo: 'video', hora: '12:30', texto: '', ruta: 'medios/2026-12-17/123000-video.webm' },
  ]);
});

test('ida y vuelta sin pérdidas', () => {
  const md = escribirPagina('2026-12-17', leerPagina(DIA));
  assert.equal(md, DIA);
});

test('conserva párrafos escritos en otro editor', () => {
  const md = '# Lo que sea\n\nUn párrafo\nde dos líneas.\n\n- un ítem\n\nOtro párrafo.\n';
  const bloques = leerPagina(md);
  assert.deepEqual(sinId(bloques).map((b) => b.tipo), ['libre', 'texto', 'libre']);
  assert.equal(escribirPagina('2026-12-17', bloques).split('\n\n').slice(1).join('\n\n'), 'Un párrafo\nde dos líneas.\n\n- un ítem\n\nOtro párrafo.\n');
});

test('el epígrafe con corchetes se escapa', () => {
  const b = [{ id: 'x', tipo: 'imagen', hora: null, texto: 'a [b] c', ruta: 'medios/x/1-imagen.png' }];
  const md = escribirPagina('2026-12-17', b);
  assert.match(md, /!\[a \[b\\\] c\]/);
  assert.equal(leerPagina(md)[0].texto, 'a [b] c');
});

test('tipo de medio', () => {
  assert.equal(tipoDeMedio('a/b.JPG'), 'imagen');
  assert.equal(tipoDeMedio('a/1-sonido.webm'), 'sonido');
  assert.equal(tipoDeMedio('a/1-video.webm'), 'video');
  assert.equal(tipoDeMedio('a/x.mov'), 'video');
  assert.equal(tipoDeMedio('a/x.pdf'), null);
});

test('etiquetas', () => {
  assert.deepEqual(etiquetas('Mercado #Vega y #terreno, no es#esto (#otra)'), ['vega', 'terreno', 'otra']);
});

test('ruta de un medio nuevo', () => {
  assert.equal(rutaMedio('2026-12-17', new Date(2026, 11, 17, 9, 5, 3), 'sonido', 'webm'), 'medios/2026-12-17/090503-sonido.webm');
});

test('páginas sueltas: el nombre sirve de archivo y de título', () => {
  assert.equal(nombreDePagina('  Ideas   sueltas '), 'Ideas sueltas');
  for (const malo of ['', '   ', 'a/b', 'a\\b', '.oculta', '2026-12-19', 'x'.repeat(81)]) assert.equal(nombreDePagina(malo), null, malo);
  assert.equal(esSuelta('Ideas'), true);
  assert.equal(esSuelta('2026-12-19'), false);
  const md = '# Ideas\n\n- [ ] Postular\n- Una idea con **negrita** y [un enlace](https://ejemplo.cl)\n  - con sublista\n';
  assert.equal(escribirPagina('Ideas', leerPagina(md)), md);
});

test('los medios de una página suelta van a su carpeta, con el día en el nombre', () => {
  assert.equal(carpetaMedios('Plan Académico'), 'pagina-plan-academico');
  const t = new Date(2026, 11, 19, 9, 5, 7);
  assert.equal(rutaMedio('Plan Académico', t, 'imagen', 'jpg'), 'medios/pagina-plan-academico/20261219-090507-imagen.jpg');
  assert.equal(rutaMedio('2026-12-19', t, 'sonido', 'webm'), 'medios/2026-12-19/090507-sonido.webm');
});
