// Copia de las tarjetas de equipo UChile de progcomp.joliva.cl (/api/team-cards), sacada el
// 2026-12-23 porque ese endpoint va a dejar de existir. Datos en content/equipos-icpc.json, fotos
// en public/images/icpc/.
//
// Es provisoria: src/lib/teams.ts la usa solo para lo que falta en los scoreboards. Cuando estén
// completos, se borran este archivo, el JSON y las fotos.
import cards from '../../content/equipos-icpc.json';
import { parseMember } from './content';
import { url } from './paths';

export interface Card {
  year: number;
  name: string;
  members: { name: string; displayName: null; nickname: string | null; rating: number | null }[];
  photos: string[];
  placeChile: number | null;
  placeWide: number | null;
  tcpRank: number | null;
}

// Los resultados son texto libre: "Rank 48 (7° de Chile)", "1° de Chile", "Rank 2".
const number = (text: string | undefined, pattern: RegExp) => {
  const n = text?.match(pattern)?.[1];
  return n ? Number(n) : null;
};

export const teamCards: Card[] = cards.map((c) => ({
  year: c.year,
  name: c.name,
  // Quien no tiene cuenta en joliva puede traer su handle en el nombre: "Robinson Castro (Robin40)".
  members: c.members.map((m) => {
    const { name, handle } = parseMember(m.name);
    return { name, displayName: null, nickname: m.nickname ?? handle, rating: m.rating || null };
  }),
  photos: c.images.map(url),
  placeChile: number(c.results?.regional, /(\d+)° de Chile/),
  placeWide: number(c.results?.regional, /Rank (\d+)/),
  tcpRank: number(c.results?.torneoChileno, /Rank (\d+)/),
}));
