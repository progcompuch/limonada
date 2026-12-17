// Colores de rango de Codeforces, como tinta sobre papel. Gris, naranjo y rojo van un poco más
// oscuros que los originales para leerse bien sobre blanco. El segundo color es para el modo
// oscuro: los originales aclarados, para leerse sobre las fichas nocturnas.
const RANKS: [min: number, title: string, color: string, night: string][] = [
  [2400, 'Grandmaster', '#d11a1a', '#ff6b6b'],
  [2100, 'Master', '#c66a00', '#ffa94d'],
  [1900, 'Candidate Master', '#a0119e', '#e27ae0'],
  [1600, 'Expert', '#1f3fd6', '#8fa2ff'],
  [1400, 'Specialist', '#038a82', '#3fcfc4'],
  [1200, 'Pupil', '#137a13', '#62c962'],
  [1, 'Newbie', '#6f7680', '#a3abb5'],
];

export function ratingInk(rating: number | null | undefined) {
  if (!rating) return null;
  const [, title, color, night] = RANKS.find(([min]) => rating >= min)!;
  return { color, night, label: `Codeforces ${rating} · ${title}` };
}
