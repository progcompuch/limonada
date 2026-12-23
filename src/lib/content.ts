// Lee los archivos de content/ y los convierte en datos tipados para las páginas.
// Formato: títulos con #, campos como "- Clave: valor", listas anidadas con dos espacios,
// y notas para quien edita entre <!-- -->, que no se publican.
import ieeeMd from '../../content/ieeextreme.md?raw';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { url } from './paths';

export interface Member {
  name: string;
  handle: string | null;
  /** Rating de Codeforces (solo para equipos que vienen de la API). */
  rating?: number | null;
}

/**
 * Un logro de un equipo, con su tipo para que la página no tenga que leer el texto:
 * tcp (Torneo Chileno), regional, lac (Latin America Championship), wf (World Finals) u other.
 */
export interface Achievement {
  kind: 'tcp' | 'regional' | 'lac' | 'wf' | 'other';
  text: string;
}

export interface Team {
  name: string;
  year: number;
  members: Member[];
  placeChile: number | null;
  placeWide: number | null;
  achievements: Achievement[];
  photos: string[];
}

export interface Prize {
  name: string;
  year: number;
  winners: Member[];
  photo: string | null;
}

export interface Block {
  level: number;
  title: string;
  fields: Map<string, string[]>;
  paragraphs: string[];
}

// Separa un archivo en bloques por título. Cada bloque guarda sus campos
// "- Clave: valor" (con sus subitems) y sus párrafos sueltos.
export function parseBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  let current: Block = { level: 0, title: '', fields: new Map(), paragraphs: [] };
  let lastKey: string | null = null;
  let para: string[] = [];

  const flush = () => {
    if (para.length) current.paragraphs.push(para.join(' '));
    para = [];
  };
  const push = (key: string, value: string) => {
    const list = current.fields.get(key) ?? [];
    if (value) list.push(value);
    current.fields.set(key, list);
  };

  for (const raw of md.replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const line = raw.trimEnd();
    const heading = line.match(/^(#+)\s+(.*)$/);
    const field = line.match(/^- ([^:]+):\s*(.*)$/);
    const sub = line.match(/^ {2}- (.*)$/);
    if (heading) {
      flush();
      blocks.push(current);
      current = { level: heading[1].length, title: heading[2], fields: new Map(), paragraphs: [] };
      lastKey = null;
    } else if (field) {
      flush();
      lastKey = field[1];
      push(lastKey, field[2]);
    } else if (sub && lastKey) {
      push(lastKey, sub[1]);
    } else if (line.trim() === '') {
      flush();
    } else if (!line.startsWith('- ')) {
      para.push(line.trim());
    }
  }
  flush();
  blocks.push(current);
  return blocks.filter((b) => b.level > 0);
}

const one = (b: Block, key: string) => b.fields.get(key)?.[0] ?? null;

export function parseMember(text: string): Member {
  const clean = text.replace(/\*\*/g, '');
  const m = clean.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  return m ? { name: m[1], handle: m[2] } : { name: clean, handle: null };
}

function parsePlace(text: string | null): number | null {
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

// "`/images/x.jpg`" (un archivo de public/) -> "/images/x.jpg" con la ruta base del sitio delante.
// Si el archivo no existe, la compilación se detiene en vez de publicar una imagen rota.
function parsePhoto(text: string | null): string | null {
  if (!text) return null;
  const path = text.replace(/`/g, '').trim();
  if (!existsSync(join(process.cwd(), 'public', path)))
    throw new Error(`Foto "${path}": no existe public${path}`);
  return url(path);
}

// Ícono de un auspiciador: el favicon de su sitio, guardado como
// public/images/auspiciadores/<dominio>.png ("[NIC Chile](https://nic.cl)" -> nic.cl.png).
// Se usa el primer enlace de la línea; sin enlace o sin archivo, no lleva ícono.
export function donorIcon(entry: string): string | null {
  const href = entry.match(/\]\((https?:\/\/[^)]+)\)/)?.[1];
  if (!href) return null;
  const host = new URL(href).hostname.replace(/^www\./, '');
  const path = `/images/auspiciadores/${host}.png`;
  return existsSync(join(process.cwd(), 'public', path)) ? url(path) : null;
}

function parseTeam(b: Block, year: number, wideKey: string): Team {
  return {
    name: b.title,
    year,
    members: (b.fields.get('Integrantes') ?? []).map(parseMember),
    placeChile: parsePlace(one(b, 'Puesto en Chile')),
    placeWide: parsePlace(one(b, wideKey)),
    achievements: (b.fields.get('Logros') ?? []).map((text) => ({ kind: 'other' as const, text })),
    photos: [parsePhoto(one(b, 'Foto'))].filter((p): p is string => p !== null),
  };
}

function parseIeee(md: string) {
  const teams: Team[] = [];
  const prizes: Prize[] = [];
  let year = 0;
  let section = '';
  for (const b of parseBlocks(md)) {
    if (b.level === 2) year = Number(b.title);
    else if (b.level === 3) section = b.title;
    else if (b.level === 4 && section === 'Equipos') teams.push(parseTeam(b, year, 'Puesto mundial'));
    else if (b.level === 4) {
      prizes.push({
        name: b.title,
        year,
        winners: (b.fields.get('Ganador/a') ?? []).map(parseMember),
        photo: parsePhoto(one(b, 'Foto')),
      });
    }
  }
  return { teams, prizes };
}

export interface Review {
  member: Member;
  answers: { question: string; answer: string }[];
}

export interface CampTeam {
  name: string;
  members: Member[];
  photo: string | null;
}

export interface Camp {
  /** Nombre en el menú: "País año" si es internacional, "Ciudad año" si es nacional */
  label: string;
  /** La dirección de la página, armada desde `label`: "Brasil 2025" -> /experiencias/brasil-2025/ */
  slug: string;
  /** Archivo de origen, para los mensajes de error */
  file: string;
  title: string;
  kind: 'Internacional' | 'Nacional';
  year: number;
  place: string;
  intro: string;
  teams: CampTeam[];
  /** "## Participantes": quienes fueron, sin equipos (campamentos nacionales); cuántos varía cada año */
  participants: CampTeam | null;
  /** true si "## Participantes" está después de "## Fotos" en el archivo: la lista va al final */
  participantsLast: boolean;
  reviews: Review[];
  /** El título de "## Fotos..."; null si no hay fotos */
  photosTitle: string | null;
  photos: string[];
  /** "## Auspiciadores": quienes aportaron para el viaje, uno por línea */
  donors: string[];
}

// "Brasil 2025" -> "brasil-2025"; "Viña del Mar 2026" -> "vina-del-mar-2026"
const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// Un campamento por archivo en content/experiencias/ (ver _plantilla.md).
function parseCamp(file: string, raw: string): Camp {
  // Sin las notas <!-- -->, para que las listas de equipos no lean lo que hay dentro.
  const md = raw.replace(/<!--[\s\S]*?-->/g, '');
  const blocks = parseBlocks(md);
  const top = blocks.find((b) => b.level === 1);
  if (!top) throw new Error(`content/experiencias/${file}.md: falta el título "# ..."`);
  const kind = one(top, 'Tipo');
  const year = Number(one(top, 'Año'));
  if (kind !== 'Internacional' && kind !== 'Nacional')
    throw new Error(`content/experiencias/${file}.md: "- Tipo:" debe ser Internacional o Nacional`);
  if (!Number.isInteger(year)) throw new Error(`content/experiencias/${file}.md: falta "- Año:"`);

  const isSection = (b: Block) => /^(Experiencia|Fotos|Auspiciadores|Participantes)/.test(b.title);
  // Las líneas "- ..." de una sección "## Título", hasta la siguiente "## ".
  const listItems = (title: string) =>
    [...md.split(`## ${title}`)[1].split('\n## ')[0].matchAll(/^- (.+)$/gm)].map((m) => m[1].trim());
  // Cada "## Equipo" lista sus integrantes como lista simple ("- Nombre (**handle**)").
  const teams = blocks
    .filter((b) => b.level === 2 && !isSection(b))
    .map((b) => {
      return {
        name: b.title,
        members: listItems(b.title).filter((l) => !l.startsWith('Foto:')).map(parseMember),
        photo: parsePhoto(one(b, 'Foto')),
      };
    });

  const reviews: Review[] = blocks
    .filter((b) => b.level === 3)
    .map((b) => ({
      member: parseMember(b.title),
      answers: b.paragraphs.map((p) => {
        const m = p.match(/^\*\*(.+?):\*\*\s*(.*)$/);
        return m ? { question: m[1], answer: m[2] } : { question: '', answer: p };
      }),
    }));

  // Misma forma que un equipo (lista de personas y una foto opcional), pero de cualquier tamaño.
  const participantsBlock = blocks.find((b) => b.level === 2 && b.title.startsWith('Participantes'));
  const participants = participantsBlock
    ? {
        name: participantsBlock.title,
        members: listItems(participantsBlock.title).filter((l) => !l.startsWith('Foto:')).map(parseMember),
        photo: parsePhoto(one(participantsBlock, 'Foto')),
      }
    : null;
  const donorsBlock = blocks.find((b) => b.level === 2 && b.title.startsWith('Auspiciadores'));
  const photosBlock = blocks.find((b) => b.level === 2 && b.title.startsWith('Fotos'));
  const participantsLast =
    !!participantsBlock && !!photosBlock && blocks.indexOf(participantsBlock) > blocks.indexOf(photosBlock);
  // "Lugar: Campinas, Brasil": el país para los internacionales, la ciudad para los nacionales
  const place = one(top, 'Lugar') ?? '';
  const parts = place.split(',').map((p) => p.trim()).filter(Boolean);
  const where = kind === 'Internacional' ? parts.at(-1) : parts[0];
  if (!where) throw new Error(`content/experiencias/${file}.md: falta "- Lugar: Ciudad, País"`);
  const label = `${where} ${year}`;
  return {
    label,
    slug: slugify(label),
    file,
    title: top.title,
    kind,
    year,
    place,
    intro: top.paragraphs[0] ?? '',
    teams,
    participants,
    participantsLast,
    reviews,
    photosTitle: photosBlock?.title ?? null,
    photos: (photosBlock?.fields.get('Foto') ?? []).map((p) => parsePhoto(p)).filter((p): p is string => p !== null),
    donors: donorsBlock ? listItems(donorsBlock.title) : [],
  };
}

export const ieee = parseIeee(ieeeMd);
const campFiles = import.meta.glob<string>('../../content/experiencias/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});
/** Los campamentos, del más nuevo al más viejo. Los archivos que empiezan con "_" no se publican. */
export const camps: Camp[] = Object.entries(campFiles)
  .map(([path, md]) => [path.split('/').pop()!.replace(/\.md$/, ''), md] as const)
  .filter(([file]) => !file.startsWith('_'))
  .map(([file, md]) => parseCamp(file, md))
  .sort((a, b) => b.year - a.year || a.label.localeCompare(b.label));

// Dos campamentos con el mismo nombre en el menú tendrían la misma dirección.
for (const [i, c] of camps.entries()) {
  const other = camps.find((d, j) => j !== i && d.slug === c.slug);
  if (other)
    throw new Error(
      `content/experiencias: ${c.file}.md y ${other.file}.md se llaman los dos "${c.label}" en el menú. Cambia el Lugar o el Año de uno.`,
    );
}

export function groupByYear<T extends { year: number }>(items: T[]): [number, T[]][] {
  const map = new Map<number, T[]>();
  for (const it of items) map.set(it.year, [...(map.get(it.year) ?? []), it]);
  return [...map.entries()].sort((a, b) => b[0] - a[0]);
}

// Markdown en línea mínimo (enlaces, negrita, código) para los textos sueltos.
export function inlineMd(text: string): string {
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-pen underline decoration-pen/40 underline-offset-4 hover:decoration-pen">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-ink">$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
