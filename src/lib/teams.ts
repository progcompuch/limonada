// Equipos ICPC de la UChile, armados al compilar desde los scoreboards de progcomp.joliva.cl: los
// mismos que muestran sus páginas de Ranking > ICPC (Regionales, Torneo Chileno, Programadores de
// América, World Finals). Código en ProgCompJOlivaApi, Controllers/IcpcEvents/IcpcEventsController.cs.
//
//   GET {API}/api/icpc-events/catalog          qué años tiene cada evento
//   GET {API}/api/icpc-events/{evento}/{año}   el scoreboard: puesto, nombre, integrantes, fotos
//
// Cada equipo es una temporada: su Regional ("latam") y su Torneo Chileno ("tcp") de ese año, y la
// Latin America Championship ("pda") y la World Finals ("wf") del año siguiente, que es cuando
// se juegan. Las filas de un mismo equipo en distintos eventos se juntan por integrantes en común o
// por nombre parecido.
//
// Lo que falta en los scoreboards (equipos, integrantes, fotos, puestos) se completa por ahora con una
// copia de las tarjetas de equipo de joliva (cards.ts). Si el dato está en la API, gana la API.
//
// Si la API falla, la compilación se detiene: mejor no publicar un sitio con equipos faltantes.
import type { Achievement, Member, Team } from './content';
import { teamCards, type Card } from './cards';
import { equipos, fill } from './textos';

export const API_URL = (import.meta.env.PROGCOMP_API_URL ?? 'https://progcomp.joliva.cl:8443').replace(/\/$/, '');
// En los scoreboards la universidad aparece como "UChile" o "Universidad de Chile".
const ORG_NAMES = new Set(['UChile', 'Universidad de Chile']);
const CHILE = new Set(['CL', 'Chile']);

type EventKey = 'latam' | 'tcp' | 'pda' | 'wf';
// En este orden se elige de qué evento sale el nombre, los integrantes y las fotos primero.
const EVENTS: EventKey[] = ['latam', 'tcp', 'pda', 'wf'];
// Temporada = año del evento menos esto.
const SEASON_OFFSET: Record<EventKey, number> = { latam: 0, tcp: 0, pda: 1, wf: 1 };

interface EventMember { name: string | null; displayName: string | null; nickname: string | null; rating: number | null }
interface EventRow {
  officialRank: number | null;
  name: string;
  institution: string | null;
  organizationName: string | null;
  country: string | null;
  qualifiedNote: string | null;
  photos: string[] | null;
  members: EventMember[];
}

async function fetchJson<T>(url: string, what: string): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`No se pudieron cargar ${what} desde ${url}: ${lastError}`);
}

const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${API_URL}${path}`);
const ours = (r: EventRow) => ORG_NAMES.has(r.organizationName ?? '') || ORG_NAMES.has(r.institution ?? '');

/** Una aparición de un equipo UChile en un evento */
interface Entry {
  event: EventKey;
  eventYear: number;
  season: number;
  row: EventRow;
  /** Puesto entre los equipos chilenos (Regional y Torneo Chileno) */
  chileRank: number | null;
}

// Personas que cambiaron de apellido y siguen con el anterior en algún scoreboard.
const RENAMED = new Map([
  ['Javier Valdés', 'Javier Marinkovic'],
  ['Pablo Astudillo', 'Pablo Quinteros'],
]);
const currentName = (name: string | null) => (name && RENAMED.get(name.trim())) ?? name;
const withCurrentNames = (row: EventRow): EventRow => ({
  ...row,
  members: row.members.map((m) => ({ ...m, name: currentName(m.name), displayName: currentName(m.displayName) })),
});

async function fetchEntries(): Promise<Entry[]> {
  const catalog = await fetchJson<{ event: string; years: number[] }[]>(
    `${API_URL}/api/icpc-events/catalog`,
    'el catálogo de eventos ICPC',
  );
  const jobs = EVENTS.flatMap((event) =>
    (catalog.find((c) => c.event === event)?.years ?? []).map(async (eventYear) => {
      const { rows } = await fetchJson<{ rows: EventRow[] }>(
        `${API_URL}/api/icpc-events/${event}/${eventYear}`,
        `el scoreboard ${event} ${eventYear}`,
      );
      // Puesto en Chile: entre las filas chilenas con puesto oficial, en orden.
      const chilean = rows
        .filter((r) => CHILE.has(r.country ?? '') && r.officialRank !== null)
        .sort((a, b) => a.officialRank! - b.officialRank!);
      return rows.filter(ours).map((row) => ({
        event,
        eventYear,
        season: eventYear - SEASON_OFFSET[event],
        row: withCurrentNames(row),
        chileRank: row.officialRank === null ? null : chilean.indexOf(row) + 1 || null,
      }));
    }),
  );
  return (await Promise.all(jobs)).flat();
}

// "Claudio Gepeto Giménez" y "Claudio Gepeto" son el mismo equipo: se comparan sin tildes ni
// signos, y basta con que uno empiece como el otro.
const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const similarNames = (a: string, b: string) => {
  const [x, y] = [plain(a), plain(b)];
  return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ');
};
type Roster = Pick<EventRow, 'name' | 'members'>;
const memberKeys = (row: Roster) =>
  new Set(
    row.members.flatMap((m) => [m.nickname && `@${m.nickname.toLowerCase()}`, m.name && plain(m.name)]).filter(Boolean),
  );

// Dos filas son el mismo equipo si comparten al menos dos integrantes (por nickname o nombre) o
// tienen nombres parecidos.
function sameTeam(a: Roster, b: Roster) {
  const keys = memberKeys(a);
  const shared = b.members.filter(
    (m) => (m.nickname && keys.has(`@${m.nickname.toLowerCase()}`)) || (m.name && keys.has(plain(m.name))),
  ).length;
  return shared >= 2 || similarNames(a.name, b.name);
}

const toMember = (m: EventMember): Member => ({
  name: (m.displayName ?? m.name ?? '').trim(),
  handle: m.nickname,
  rating: m.rating || null,
});

// "Javier Oliva" y "Javier Ignacio Oliva Silva" son la misma persona: mismo primer nombre y otra
// palabra en común.
function samePerson(a: string, b: string) {
  const [x, y] = [plain(a).split(' '), plain(b).split(' ')];
  return x[0] === y[0] && x.slice(1).some((w) => y.slice(1).includes(w));
}

// Los integrantes salen de la fila que más tenga; a quien venga sin nickname se le busca en las
// otras filas del mismo equipo (otro evento puede tenerlo enlazado a su cuenta).
function mergeMembers(rows: Roster[]): Member[] {
  const named = (r: Roster) => r.members.filter((m) => m.displayName ?? m.name).length;
  const base = [...rows].sort((a, b) => named(b) - named(a))[0];
  const others = rows.flatMap((r) => r.members).filter((m) => m.nickname);
  return base.members
    .map((m) => {
      if (m.nickname || !(m.displayName ?? m.name)) return m;
      const linked = others.find((o) => samePerson(o.displayName ?? o.name ?? '', m.displayName ?? m.name ?? ''));
      return linked ?? m;
    })
    .map(toMember)
    .filter((m) => m.name);
}

// "Gold Medalist  Qualified for the World Finals in Dubai" -> ", medalla de oro"
function medal(note: string | null) {
  const m = note?.match(/\b(Gold|Silver|Bronze)\b/i)?.[1].toLowerCase();
  return m ? equipos.achievements.medals[m as 'gold' | 'silver' | 'bronze'] : '';
}

function qualification(kind: 'lac' | 'wf', entry: Entry): Achievement {
  const t = equipos.achievements[kind];
  const rank = entry.row.officialRank;
  const text =
    rank === null
      ? fill(t.noRank, { año: entry.eventYear })
      : fill(t.qualified, { año: entry.eventYear, puesto: rank, medalla: medal(entry.row.qualifiedNote) });
  return { kind, text };
}

function toTeam(season: number, entries: Entry[], card?: Card): Team & { tcpRank: number | null } {
  const by = (event: EventKey) => entries.find((e) => e.event === event);
  const ordered = EVENTS.flatMap((event) => entries.filter((e) => e.event === event));
  const regional = by('latam');
  const tcp = by('tcp');
  const pda = by('pda');
  const wf = by('wf');

  const rosters: Roster[] = [...ordered.map((e) => e.row), ...(card ? [card] : [])];
  const photos = [...new Set(ordered.flatMap((e) => (e.row.photos ?? []).map(absolute)))];
  const tcpRank = tcp?.row.officialRank ?? card?.tcpRank ?? null;

  const achievements: Achievement[] = [];
  if (tcpRank !== null)
    achievements.push({ kind: 'tcp', text: fill(equipos.achievements.tcp, { puesto: tcpRank }) });
  if (pda) achievements.push(qualification('lac', pda));
  if (wf) achievements.push(qualification('wf', wf));

  return {
    name: rosters[0].name,
    year: season,
    members: mergeMembers(rosters),
    placeChile: regional?.chileRank ?? card?.placeChile ?? null,
    placeWide: regional?.row.officialRank ?? card?.placeWide ?? null,
    achievements,
    photos: photos.length ? photos : (card?.photos ?? []),
    tcpRank,
  };
}

// Orden dentro de cada año: por puesto en la Regional (latinoamericano y, si no está, en Chile).
// Los equipos sin Regional (la temporada en curso) van después, por puesto en el Torneo Chileno.
const rank = (n: number | null | undefined) => n ?? Infinity;

async function loadIcpcTeams(): Promise<Team[]> {
  const entries = await fetchEntries();
  const seasons = new Map<number, Entry[][]>();
  // Cada fila se suma al equipo de su temporada con el que calce, o arma uno nuevo; se recorren
  // en el orden de EVENTS para que la Regional defina los equipos.
  for (const event of EVENTS) {
    for (const entry of entries.filter((e) => e.event === event)) {
      const teams = seasons.get(entry.season) ?? [];
      const team = teams.find((t) => t.every((e) => e.event !== event) && t.some((e) => sameTeam(e.row, entry.row)));
      if (team) team.push(entry);
      else teams.push([entry]);
      seasons.set(entry.season, teams);
    }
  }
  // Cada tarjeta completa al equipo de su año con el que calce, o es un equipo sin scoreboard.
  const cardOf = new Map<Entry[], Card>();
  for (const card of teamCards) {
    const teams = seasons.get(card.year) ?? [];
    let team = teams.find((t) => !cardOf.has(t) && t.some((e) => sameTeam(e.row, card)));
    if (!team) teams.push((team = []));
    cardOf.set(team, card);
    seasons.set(card.year, teams);
  }
  return [...seasons.entries()]
    .sort((a, b) => b[0] - a[0])
    .flatMap(([season, teams]) =>
      teams
        .map((t) => toTeam(season, t, cardOf.get(t)))
        .sort(
          (a, b) =>
            rank(a.placeWide) - rank(b.placeWide) || rank(a.placeChile) - rank(b.placeChile) || rank(a.tcpRank) - rank(b.tcpRank),
        )
        .map(({ tcpRank, ...team }) => team),
    );
}

export const icpcTeams = await loadIcpcTeams();

const firstYear = Math.min(...icpcTeams.map((t) => t.year));
const lastYear = Math.max(...icpcTeams.map((t) => t.year));

export const stats = {
  firstYear,
  lastYear,
  seasons: new Set(icpcTeams.map((t) => t.year)).size,
  icpcTeams: icpcTeams.length,
  firstPlaces: icpcTeams.filter((t) => t.placeChile === 1).length,
  worldFinals: icpcTeams.filter((t) => t.achievements.some((a) => a.kind === 'wf')).length,
};

// Logros destacados (World Finals y Latin America Championship), en orden cronológico: del más
// antiguo al más reciente y, en una misma temporada, la Latin America Championship antes que la
// World Finals (se juega primero).
export const milestones = icpcTeams
  .flatMap((t) =>
    t.achievements
      .filter((a) => a.kind === 'lac' || a.kind === 'wf')
      .map((a) => ({ team: t, text: a.text, worldFinals: a.kind === 'wf' })),
  )
  .sort((a, b) => a.team.year - b.team.year || Number(a.worldFinals) - Number(b.worldFinals));
