// Colores de rango de Codeforces, como tinta sobre papel. Gris, naranjo y rojo van un poco más
// oscuros que los originales para leerse bien sobre blanco.
const RANKS: [min: number, title: string, color: string][] = [
  [2400, 'Grandmaster', '#d11a1a'],
  [2100, 'Master', '#c66a00'],
  [1900, 'Candidate Master', '#a0119e'],
  [1600, 'Expert', '#1f3fd6'],
  [1400, 'Specialist', '#038a82'],
  [1200, 'Pupil', '#137a13'],
  [1, 'Newbie', '#6f7680'],
];

export function ratingInk(rating: number | null | undefined) {
  if (!rating) return null;
  const [, title, color] = RANKS.find(([min]) => rating >= min)!;
  return { color, label: `Codeforces ${rating} · ${title}` };
}
