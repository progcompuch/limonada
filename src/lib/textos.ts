// Los textos de las páginas, en content/textos/: un archivo por parte del sitio (sitio.md para lo
// que va en todas, portada.md, equipos.md y experiencias.md). Mismo formato que el resto de
// content/: "## Sección", campos "- Qué es: texto" (con subitems para listas) y párrafos.
//
// Si falta una sección o un campo, la compilación se detiene diciendo cuál y en qué archivo, en vez
// de publicar una página con un hueco.
import sitioMd from '../../content/textos/sitio.md?raw';
import portadaMd from '../../content/textos/portada.md?raw';
import equiposMd from '../../content/textos/equipos.md?raw';
import experienciasMd from '../../content/textos/experiencias.md?raw';
import { parseBlocks, type Block } from './content';

function reader(file: string, block: Block) {
  const where = `content/textos/${file} > ${block.title}`;
  return {
    /** "- Qué es: texto" */
    field(key: string): string {
      const value = block.fields.get(key)?.[0];
      if (!value) throw new Error(`${where}: falta "- ${key}: ..."`);
      return value;
    },
    /** "- Qué es:" con subitems "  - ..." */
    list(key: string): string[] {
      const values = block.fields.get(key);
      if (!values?.length) throw new Error(`${where}: falta "- ${key}:" con su lista`);
      return values;
    },
    /** Los párrafos de la sección */
    text(): string {
      if (!block.paragraphs.length) throw new Error(`${where}: falta el párrafo`);
      return block.paragraphs.join('\n\n');
    },
  };
}

function load(file: string, md: string) {
  const blocks = parseBlocks(md);
  const find = (title: string) => {
    const i = blocks.findIndex((b) => b.level === 2 && b.title === title);
    if (i < 0) throw new Error(`content/textos/${file}: falta la sección "## ${title}"`);
    return i;
  };
  return {
    section: (title: string) => reader(file, blocks[find(title)]),
    /** Las "### ..." de una sección, en orden, con su título */
    items(title: string) {
      const start = find(title);
      const end = blocks.findIndex((b, j) => j > start && b.level <= 2);
      return blocks
        .slice(start + 1, end < 0 ? undefined : end)
        .filter((b) => b.level === 3)
        .map((b) => ({ title: b.title, ...reader(file, b) }));
    },
  };
}

/** "Temporada {año}" + { año: 2026 } -> "Temporada 2026" */
export const fill = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{([^{}\s]+)\}/g, (all, key: string) => (key in vars ? String(vars[key]) : all));

/** "1 equipo" / "5 equipos": `one` para uno, `many` (con {n}) para el resto */
export const count = (n: number, one: string, many: string) => (n === 1 ? one : fill(many, { n }));

const sitioFile = load('sitio.md', sitioMd);
const identidad = sitioFile.section('Identidad');
const enlaces = sitioFile.section('Enlaces');
const menu = sitioFile.section('Menú');
const pie = sitioFile.section('Pie');
const noEncontrada = sitioFile.section('Página no encontrada');

export const sitio = {
  tabTitle: identidad.field('Título de la pestaña'),
  title: identidad.field('Título'),
  lead: identidad.field('Lema'),
  logo: identidad.field('Logo'),
  logoSmall: identidad.field('Logo pequeño'),
  shareImageAlt: identidad.field('Imagen al compartir'),
  links: {
    domain: enlaces.field('Dominio'),
    instagram: enlaces.field('Instagram'),
    telegram: enlaces.field('Telegram'),
    training: enlaces.field('Sitio para entrenar'),
    trainingName: enlaces.field('Nombre del sitio para entrenar'),
    typing: enlaces.field('Sitio de tipeo'),
    typingName: enlaces.field('Nombre del sitio de tipeo'),
    email: enlaces.field('Correo'),
  },
  menu: {
    equipos: menu.field('Equipos'),
    experiencias: menu.field('Experiencias'),
    acerca: menu.field('Acerca'),
    instagram: menu.field('Botón Instagram'),
  },
  footer: {
    navigation: pie.field('Navegación'),
    community: pie.field('Comunidad'),
    location: pie.field('Ubicación'),
    contact: pie.field('Contacto'),
    email: pie.field('Correo'),
    showEmail: pie.field('Mostrar correo'),
    noScript: pie.field('Sin JavaScript'),
    instagram: pie.field('Instagram'),
  },
  notFound: {
    eyebrow: noEncontrada.field('Etiqueta'),
    title: noEncontrada.field('Título'),
    homeButton: noEncontrada.field('Botón inicio'),
    text: noEncontrada.text(),
  },
};

const portadaFile = load('portada.md', portadaMd);
const inicio = portadaFile.section('Inicio');
const cifras = portadaFile.section('Cifras');
const acerca = portadaFile.section('Acerca');
const postit = portadaFile.section('Post-it');
const delAño = portadaFile.section('Equipos del año');
const finales = portadaFile.section('Camino a las finales');
const fichas = portadaFile.section('Fichas');
const quienes = portadaFile.section('Quiénes somos');

export const portada = {
  hero: {
    eyebrow: inicio.field('Etiqueta'),
    title: inicio.field('Título'),
    phrases: inicio.list('Frases'),
    whoButton: inicio.field('Botón hacia Quiénes somos'),
    telegramButton: inicio.field('Botón Telegram'),
  },
  stats: {
    teams: cifras.field('Equipos'),
    firstPlaces: cifras.field('Primeros lugares'),
    worldFinals: cifras.field('World Finals'),
  },
  about: { title: acerca.field('Título'), instagramButton: acerca.field('Botón Instagram'), text: acerca.text() },
  postit: { title: postit.field('Título'), text: postit.text() },
  season: { eyebrow: delAño.field('Etiqueta'), title: delAño.field('Título'), button: delAño.field('Botón') },
  finals: { title: finales.field('Título'), text: finales.text() },
  cards: {
    more: fichas.field('Ver más'),
    items: portadaFile.items('Fichas').map((c) => ({ title: c.title, href: c.field('Enlace'), text: c.text() })),
  },
  who: { title: quienes.field('Título'), button: quienes.field('Botón'), text: quienes.text() },
};

const equiposFile = load('equipos.md', equiposMd);
const equiposMenu = equiposFile.section('Menú');
const icpc = equiposFile.section('ICPC');
const ieee = equiposFile.section('IEEEXtreme');
const ficha = equiposFile.section('Ficha de equipo');
const logros = equiposFile.section('Logros');

export const equipos = {
  menu: { group: equiposMenu.field('Grupo'), icpc: equiposMenu.field('ICPC'), ieee: equiposMenu.field('IEEEXtreme') },
  icpc: {
    tabTitle: icpc.field('Título de la pestaña'),
    description: icpc.field('Descripción'),
    eyebrow: icpc.field('Etiqueta'),
    title: icpc.field('Título'),
    statTeams: icpc.field('Cifra equipos'),
    statFirstPlaces: icpc.field('Cifra primeros lugares'),
    statWorldFinals: icpc.field('Cifra World Finals'),
    source: icpc.field('Fuente'),
    oneTeam: icpc.field('Un equipo'),
    teams: icpc.field('Equipos'),
    text: icpc.text(),
  },
  ieee: {
    tabTitle: ieee.field('Título de la pestaña'),
    description: ieee.field('Descripción'),
    eyebrow: ieee.field('Etiqueta'),
    title: ieee.field('Título'),
    oneTeam: ieee.field('Un equipo'),
    teams: ieee.field('Equipos'),
    venuePhoto: ieee.field('Foto de la sede'),
    prizes: ieee.field('Premios'),
    prize: ieee.field('Premio'),
    text: ieee.text(),
  },
  achievements: {
    tcp: logros.field('Torneo Chileno'),
    lac: {
      qualified: logros.field('Latin America Championship'),
      noRank: logros.field('Latin America Championship sin puesto'),
    },
    wf: { qualified: logros.field('World Finals'), noRank: logros.field('World Finals sin puesto') },
    medals: {
      gold: logros.field('Medalla de oro'),
      silver: logros.field('Medalla de plata'),
      bronze: logros.field('Medalla de bronce'),
    },
  },
  card: {
    noPhoto: ficha.field('Sin foto'),
    placeChile: ficha.field('Puesto en Chile'),
    placeIcpc: ficha.field('Puesto ICPC'),
    placeIeee: ficha.field('Puesto IEEEXtreme'),
  },
};

const experienciasFile = load('experiencias.md', experienciasMd);
const expMenu = experienciasFile.section('Menú');
const campamento = experienciasFile.section('Campamento');

export const experiencias = {
  menu: {
    national: expMenu.field('Nacionales'),
    international: expMenu.field('Internacionales'),
    empty: expMenu.field('Sin campamentos'),
  },
  camp: {
    description: campamento.field('Descripción'),
    eyebrowNational: campamento.field('Etiqueta nacional'),
    eyebrowInternational: campamento.field('Etiqueta internacional'),
    team: campamento.field('Equipo'),
    participants: campamento.field('Participantes'),
    onePerson: campamento.field('Una persona'),
    people: campamento.field('Personas'),
    reviews: campamento.field('Experiencia'),
    photos: campamento.field('Fotos'),
    donorsEyebrow: campamento.field('Sobre los auspiciadores'),
    donors: campamento.field('Auspiciadores'),
  },
};
