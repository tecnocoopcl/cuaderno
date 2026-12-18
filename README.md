# Cuaderno

Un cuaderno por día, guardado en el Solid Pod de cada socio. Cada día es una
página donde cae, con su hora, todo lo que se anota ese día: tareas, texto,
imágenes, sonidos y videos. Sirve como lista de tareas diaria y como diario
de campo multimedia (diario de imágenes, sonidos y videos para levantar
información).

Sigue el mismo patrón que Notas y Por Hacer: la misma build funciona suelta
(con su propio login Solid) y alojada en **espacio** (con la sesión que le
presta el escritorio).

## Qué hace (v0.1)

- **Página del día**: escribir y presionar Enter agrega un bloque; con el
  botón de tarea (o empezando con `[] `) agrega una casilla. Clic en un
  bloque para editarlo; vaciarlo lo quita. Las `#etiquetas` se resaltan y se
  juntan bajo el título.
- **Medios**: tomar foto, grabar sonido o grabar video con la cámara y el
  micrófono del equipo, o adjuntar o soltar archivos. Cada medio lleva un
  epígrafe opcional. Quitar un medio borra también su archivo (se confirma).
- **Días** en el lateral, agrupados por mes, con puntos de color según lo que
  tiene cada uno (imagen, sonido, video).
- **Pendientes**: las tareas sin marcar de días anteriores; se marcan ahí
  mismo y el cambio queda en su día.
- **Hoja de contacto**: todos los medios del cuaderno en un mosaico, con
  filtro por tipo; cada cuadro lleva a su día.

Solo los días de hoy anotan la hora en lo nuevo (en un día pasado sería la
hora de ahora, no la del día).

## Dónde se guarda cada cosa

| Qué | Dónde |
|---|---|
| Un día | `<pod>/Documentos/Cuaderno/AAAA-MM-DD.md` |
| Sus medios | `<pod>/Documentos/Cuaderno/medios/AAAA-MM-DD/HHMMSS-tipo.ext` |

El día es Markdown común, así que se abre también en Notas y en Escribir:

```markdown
# Jueves 17 de diciembre de 2026

- [ ] 09:10 Cargar la grabadora
- [x] Pedir permiso a las locatarias
- 11:42 ![Puesto de flores](medios/2026-12-17/114200-imagen.jpg)
- 12:05 ![](medios/2026-12-17/120500-sonido.webm)
- Pregones superpuestos; volver el viernes. #terreno
```

Lo que no es un ítem de lista (un párrafo escrito en otro editor) se
conserva tal cual. El tipo de medio va en el nombre del archivo porque un
`.webm` puede ser sonido o video.

**Guardado.** Cada cambio queda al instante en este equipo (`localStorage`)
y sube al pod menos de un segundo después de dejar de editar, al cambiar de
día o al ocultar la pestaña. Las escrituras son condicionales (ETag): si el
día cambió en otro equipo, la app pregunta en vez de pisarlo. Un medio entra
en la página recién cuando su archivo está arriba.

## Cámara y micrófono dentro de espacio

Suelta en el navegador, grabar pide permiso como cualquier sitio. Dentro de
espacio, la app declara `media: ["camera", "microphone"]` en su manifiesto
(ADR-049 de espacio): el shell le da `allow` al iframe solo para eso y
pregunta al socio la primera vez. Con un shell anterior, o si el socio dice
que no, la grabadora ofrece elegir un archivo.

## Desarrollo

```bash
npm install
npm run dev          # http://localhost:5186
npm test             # el formato de la página
```

Para probar la interfaz sin sesión: `http://localhost:5186/?pod=falso` usa
un pod en memoria (`src/dev/podFalso.js`, solo en desarrollo; se pierde al
recargar).

Contra espacio local: `ESPACIO_DEV_APPS='cuaderno=http://localhost:5186'`,
con el manifiesto ya en el catálogo.

## Para sumarla a espacio

`espacio/cuaderno.json` es el manifiesto: va en
`packages/catalog/apps/` de espacio, con su ícono en
`apps/shell/src/icons/cuaderno.svg` (el de `public/favicon.svg` sirve), y
el origen nuevo en el `frame-src` de `apps/shell/index.html`
(`npm run catalog:check` en la raíz lo verifica). Antes tiene que estar
desplegada en `cuaderno.tecnocooperativa.cl`.

## Publicar

Se aloja en medio, como el visor: `git push medio main` construye la
imagen (`Dockerfile`: pruebas, build y nginx) y la deja en
`https://cuaderno.tecnocooperativa.cl`.

## Rutas

| Ruta | Vista |
|---|---|
| `/` | Hoy |
| `/dia/AAAA-MM-DD` | Un día |
| `/pendientes` | Tareas sin marcar de días anteriores |
| `/hoja` | Hoja de contacto |
