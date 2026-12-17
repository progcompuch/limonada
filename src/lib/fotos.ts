// El encuadre de cada foto (content/fotos.md): qué parte se ve cuando no cabe entera en su marco.
// Se busca por el nombre del archivo, el final de la dirección de la foto.
import fotosMd from '../../content/fotos.md?raw';
import { parseBlocks } from './content';

const DEFAULT = '50% 30%';

const framings = new Map<string, string>();
for (const block of parseBlocks(fotosMd)) {
  for (const [file, [value]] of block.fields) {
    const v = (value ?? '').trim();
    if (v !== 'completa' && !/^\d{1,3}% \d{1,3}%$/.test(v))
      throw new Error(`content/fotos.md: "${file}: ${v}" debe ser "X% Y%" (por ejemplo 100% 50%) o "completa"`);
    framings.set(file.trim(), v);
  }
}

const fileOf = (src: string) => decodeURIComponent(src.split('?')[0].split('/').pop() ?? '');

/** Clase y estilo para una <img> que llena su marco: la foto se recorta según su encuadre, o entera. */
export function framing(src: string): { class: string; style: string } {
  const v = framings.get(fileOf(src)) ?? DEFAULT;
  return v === 'completa'
    ? { class: 'object-contain bg-paper-shade', style: '' }
    : { class: 'object-cover', style: `object-position: ${v}` };
}
