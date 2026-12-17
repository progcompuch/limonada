// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// BASE_PATH permite publicar el sitio bajo una subruta (p. ej. /demo).
// Sin variable, el sitio vive en la raíz del dominio.
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://uchile.progcomp.cl',
  base: process.env.BASE_PATH ?? '/',
  vite: {
    plugins: [tailwindcss()],
  },
});
