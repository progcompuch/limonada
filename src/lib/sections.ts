// Las secciones del menú de arriba que tienen menú a la izquierda: Equipos y Experiencias.
import { camps } from './content';
import { equipos, experiencias } from './textos';
import { url } from './paths';

export interface SideItem {
  href: string;
  label: string;
}
export interface SideGroup {
  label: string;
  items: SideItem[];
  /** Texto si el grupo todavía no tiene páginas */
  empty?: string;
}

// Para agregar otra competencia: una página en src/pages/equipos/ y una línea acá.
export const equiposNav: SideGroup[] = [
  {
    label: equipos.menu.group,
    items: [
      { href: url('/equipos/icpc/'), label: equipos.menu.icpc },
      { href: url('/equipos/ieeextreme/'), label: equipos.menu.ieee },
    ],
  },
];

export const campHref = (slug: string) => url(`/experiencias/${slug}/`);

// Un grupo por tipo de campamento; cada campamento es un archivo en content/experiencias/.
export const experienciasNav: SideGroup[] = (['Nacional', 'Internacional'] as const).map((kind) => ({
  label: kind === 'Internacional' ? experiencias.menu.international : experiencias.menu.national,
  items: camps.filter((c) => c.kind === kind).map((c) => ({ href: campHref(c.slug), label: c.label })),
  empty: experiencias.menu.empty,
}));

/** Primera página de cada sección: a donde lleva el menú de arriba. */
export const equiposHome = equiposNav[0].items[0].href;
// El primer campamento del menú: el nacional más nuevo, o el internacional si no hay nacionales.
export const experienciasHome = experienciasNav.find((g) => g.items.length)?.items[0].href ?? url('/');
