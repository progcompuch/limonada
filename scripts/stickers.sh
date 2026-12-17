#!/usr/bin/env bash
# Genera public/stickers/*.webp (400 px) y los íconos desde las ranas de frogcomps.
# A los stickers sin borde blanco se les agrega uno (crecer la máscara y rellenar de blanco).
# Uso: scripts/stickers.sh [carpeta-frogcomps]   (por defecto ../frogcomps). Requiere vips.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=${1:-../frogcomps}
OUT=public/stickers
export VIPS_WARNING=0
mkdir -p "$OUT"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT

# nombre-en-el-sitio:archivo-en-frogcomps
CON_BORDE="normal:normal-borde happy:happy-borde absolute-cinema:absolute-cinema-borde asomau:asomau-borde
  pwease:pwease-borde actually:actually-borde eepy:eepy-borde watermelon:watermelon-1-borde"
SIN_BORDE="progcompuch:progcompuch pesas:pesas medalla:medalla damn-code:damn-code sad:sad"

for pair in $CON_BORDE; do
  vips thumbnail "$SRC/${pair#*:}.png" "$OUT/${pair%%:*}.webp[Q=82,alpha_q=90,strip]" 400
done
for pair in $SIN_BORDE; do
  vips thumbnail "$SRC/${pair#*:}.png" "$T/s.png" 388
  vips embed "$T/s.png" "$T/p.png" 10 10 408 408 --extend background --background "0 0 0 0"
  vips extract_band "$T/p.png" "$T/a.png" 3
  vips gaussblur "$T/a.png" "$T/b.png" 2.6
  vips relational_const "$T/b.png" "$T/m.png" moreeq 6
  vips gaussblur "$T/m.png" "$T/m2.png" 0.7
  vips cast "$T/m2.png" "$T/m3.png" uchar
  vips black "$T/k.png" 408 408 --bands 3
  vips linear "$T/k.png" "$T/w.png" 1 255 --uchar
  vips bandjoin "$T/w.png $T/m3.png" "$T/base.png"
  vips composite2 "$T/base.png" "$T/p.png" "$T/out.png" over
  vips copy "$T/out.png" "$OUT/${pair%%:*}.webp[Q=82,alpha_q=90,strip]"
done

vips thumbnail "$SRC/normal-borde.png" "$OUT/logo.webp[Q=85,alpha_q=95,strip]" 112
vips thumbnail "$SRC/normal-borde.png" public/favicon.png 64
vips thumbnail "$SRC/normal-borde.png" public/apple-touch-icon.png 180
echo "listo: $(ls "$OUT" | wc -l) stickers en $OUT"
