# limonada

Demo del nuevo sitio de Programación Competitiva UChile, hecho con [Astro](https://astro.build) 7 y Tailwind CSS 4.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # genera dist/
npm run preview   # sirve dist/
```

Para publicar bajo una subruta, compilar con `BASE_PATH=/subruta`. Toda ruta interna pasa por
`url()` (`src/lib/paths.ts`) para respetar la ruta base; las de CSS las corrige Vite.

La imagen que aparece al compartir un enlace del sitio es `public/og.png` (1200×630). Se hace con
`scripts/og-image.sh`; si cambia el nombre o el lema, hay que cambiarlos en el script y volver a
correrlo.

### GitHub Pages (uchile.progcomp.cl)

`.github/workflows/deploy.yml` compila el sitio en la raíz del dominio y lo publica en GitHub
Pages. Corre con cada push a `main`, a mano desde la pestaña Actions ("Publicar sitio" > Run
workflow) y todos los días a las 06:00 de Chile, para recoger los equipos nuevos de joliva sin
hacer push. Si la API de joliva falla, la compilación se detiene y queda publicada la versión
anterior.

Para dejarlo andando, una sola vez:

1. En el repositorio, Settings > Pages > Build and deployment > Source: **GitHub Actions**.
2. En el DNS de progcomp.cl, un registro `CNAME` de `uchile` hacia `<cuenta>.github.io`
   (la cuenta u organización dueña del repositorio, por ejemplo `progcompuch.github.io`).
3. En Settings > Pages > Custom domain: `uchile.progcomp.cl`, y cuando GitHub valide el
   certificado, marcar **Enforce HTTPS**.

Con un workflow propio, GitHub no usa un archivo `CNAME` en el sitio: el dominio queda guardado
en la configuración de Pages.

## Contenido

Todo el texto sale de los archivos Markdown de `content/` (salvo los equipos ICPC, que vienen
de la API). Para cambiar un equipo o un texto se edita el Markdown, no las páginas. Las notas
entre `<!-- -->` son para quien edita y no se publican.

Los textos de las páginas (títulos, párrafos, botones, etiquetas) están en `content/textos/`,
un archivo por parte del sitio:

| Archivo | Qué tiene |
|---|---|
| `textos/sitio.md` | lo de todas las páginas: nombre, lema, enlaces, correo, menú y pie |
| `textos/portada.md` | la portada, de arriba hacia abajo |
| `textos/equipos.md` | las páginas de ICPC e IEEEXtreme y las fichas de equipo |
| `textos/experiencias.md` | lo que se repite en las páginas de campamentos |

Cada línea `- Qué es: texto` tiene a la izquierda el nombre con que el código la busca (no se
cambia) y a la derecha el texto que se ve. Si falta una, la compilación se detiene diciendo
cuál (`src/lib/textos.ts`). Los logros de los equipos ("Clasificado a la World Finals…") se arman
en cada compilación desde los resultados de la API, con la redacción de `textos/equipos.md` >
Logros. En el código quedan solo las etiquetas para lectores de pantalla.

Los datos están en el resto de `content/`, y `src/lib/content.ts` los lee:

| Página | Fuente |
|---|---|
| `/` | `textos/portada.md` + datos calculados de los equipos ICPC |
| `/equipos/icpc/` | API de progcomp.joliva.cl + `equipos-icpc.json` (ver abajo) |
| `/equipos/ieeextreme/` | `ieeextreme.md` |
| `/experiencias/<lugar-año>/` | un archivo por campamento en `content/experiencias/` |

### Menú y secciones

El menú de arriba tiene tres entradas: **Equipos**, **Experiencias** y **Acerca**. Equipos y
Experiencias usan `src/layouts/SectionLayout.astro`, que pone un menú a la izquierda; las
entradas de ese menú están en `src/lib/sections.ts`.

- **Equipos:** ICPC (la página de entrada) e IEEEXtreme. Para sumar otra competencia, crea su
  página en `src/pages/equipos/` y agrega una línea a `equiposNav`.
- **Experiencias:** un campamento por archivo en `content/experiencias/`, agrupados en
  nacionales (primero) e internacionales según su campo `Tipo`, del más nuevo al más viejo
  según `Año`.
  - En el menú y en la dirección, los internacionales van como "País año" (`brasil-2025`) y los
    nacionales como "Ciudad año" (`santiago-2026`), sacados del campo `Lugar`.
  - Cada dirección muestra todos los de su categoría seguidos y parte en el pedido: al bajar
    se llega al año anterior y al subir al siguiente. La dirección, el título de la pestaña y el
    menú siguen al campamento que se ve (`src/pages/experiencias/[slug].astro`).
  - Para agregar uno, copia `content/experiencias/_plantilla.md` con otro nombre. No hay que
    tocar código. Los archivos que empiezan con `_` no se publican.
  - Quienes fueron van en equipos (`## Nombre del equipo`, lo normal en los internacionales) o
    en una sola lista sin equipos y de cualquier largo (`## Participantes`, lo normal en los
    nacionales). La plantilla explica los dos.
  - El handle de cada integrante enlaza a su perfil en progcomp.joliva.cl, buscado al compilar
    por nombre completo o por handle (`src/lib/profiles.ts`). Quien no tenga perfil aparece sin
    enlace.

`/equipos/` y `/experiencias/` son páginas que redirigen a la primera página de su sección.

### Equipos ICPC desde la API

Los equipos ICPC se arman **al compilar** desde los scoreboards de progcomp.joliva.cl, los mismos
de sus páginas Ranking > ICPC (`src/lib/teams.ts`). No se consultan las tarjetas de equipo
(`/api/team-cards`), que van a dejar de existir; hay una copia guardada (ver más abajo). El código de la API está en `ProgCompJOlivaApi`
(`Controllers/IcpcEvents/IcpcEventsController.cs`).

- `GET /api/icpc-events/catalog` dice qué años tiene cada evento, y
  `GET /api/icpc-events/{evento}/{año}` trae el scoreboard. Se leen cuatro eventos: `latam`
  (Regional), `tcp` (Torneo Chileno), `pda` (Latin America Championship) y `wf` (World Finals).
- Cada equipo es una temporada: la Regional y el Torneo Chileno de ese año, y la Latin America
  Championship y la World Finals del año siguiente. Las filas de un mismo equipo se juntan por
  tener al menos dos integrantes en común o un nombre parecido.
- De los scoreboards sale todo: nombre, integrantes (con su nickname, si tienen cuenta), puesto,
  medalla y fotos. El puesto en Chile se cuenta entre las filas chilenas de la Regional.
- Lo que falte en los scoreboards se completa, por ahora, con una copia de las tarjetas de equipo
  sacada el 2026-12-23: `content/equipos-icpc.json` y `public/images/icpc/`, leídos por
  `src/lib/cards.ts`. Aporta los equipos sin scoreboard (2011-2016) y los integrantes, fotos y
  puestos que falten. Si un dato está en la API, gana la API: al completarlo desde el admin de
  joliva, reemplaza a la copia en la siguiente publicación.
- Cuando los scoreboards estén completos, se borran el JSON, las fotos, `cards.ts` y su uso en
  `teams.ts`.
- Las fotos de los scoreboards se enlazan directo a la API; si un equipo tiene varias, se hojean con flechas.
- Los nombres de usuario llevan el color de su rango en Codeforces (`src/lib/rating.ts`).
- Si la API falla, la compilación se detiene en vez de publicar equipos faltantes.
- Para usar otra API: `PROGCOMP_API_URL=https://... npm run build`.

Como se carga al compilar, un equipo nuevo en la API aparece en el sitio al volver a
publicar (cada push a `main`, o una vez al día con el workflow).

Las cifras de la portada (equipos, primeros lugares, clasificaciones a World Finals) se
cuentan desde los datos; no hay números escritos a mano.

Las fotos de IEEEXtreme y de los campamentos están en `public/images/` y se escriben desde
`/images/` en el Markdown (`` - Foto: `/images/camps/2025/brasil/pic1.jpg` ``). Si una foto no
existe, la compilación se detiene con el nombre del archivo. Las de equipos ICPC vienen de la
API.

## Estilo

Un cuaderno universitario de hoja blanca, con stickers de la rana.

- **Hoja:** papel `#fdfcf8` con cuadrícula de 24 px, el patrón de garabatos matemáticos
  `public/math-pattern-pencil.svg` a lápiz, y en pantallas medianas o más grandes los
  agujeros del espiral y la línea roja del margen. Todo está en `src/styles/global.css`.
- **Modo oscuro:** sigue al sistema, y el botón de luna/sol del menú guarda la elección. Usa la
  paleta nocturna de Telegram Desktop tal cual y el patrón en tiza `public/math-pattern.svg`.
  Los colores van en `:root[data-theme='dark']` en `global.css`; para algo puntual existe la
  variante `dark:` de Tailwind.
- **Tintas:** los colores del modo nocturno de Telegram Desktop pasados a lápiz pasta: azul
  `pen`, rojo `margin`, y el destacador celeste `marker`.
- **Piezas:** fichas (`.index-card`), fotos polaroid con cinta, un post-it, filas de
  cuaderno (`.ruled`) y botones con sombra de tinta. El pie de página es la tapa de cartón.
- **Tipografía:** IBM Plex Sans; IBM Plex Serif solo para el logotipo.
- **Stickers:** las ranas del repo `frogcomps`, en `public/stickers/`, se usan con el
  componente `Sticker.astro`. Están en WebP de 400 px. A las que no traen borde blanco
  (`progcompuch`, `pesas`, `medalla`, `damn-code`, `sad`) se les generó uno, para que
  todas parezcan recortadas.
  - El logo y el favicon son `normal-borde`.
  - Para regenerarlos o agregar otro, edita la lista de `scripts/stickers.sh` y córrelo.
  - Para cambiar el sticker de una página interna, usa la prop `sticker` de `PageHeader`.
