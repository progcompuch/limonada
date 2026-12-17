// Antepone la ruta base del sitio (astro.config: base) a una ruta interna.
// url('/equipos/icpc/') -> '/demo/equipos/icpc/' cuando se publica bajo /demo.
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const url = (path: string) => `${base}${path}`;
