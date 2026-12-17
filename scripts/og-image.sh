#!/usr/bin/env bash
# Genera public/og.png (1200x630), la imagen que muestran WhatsApp, Telegram, Instagram, etc. al
# compartir un enlace del sitio. Usa las fuentes de public/fonts/ y los stickers de public/stickers/.
# Si cambia el nombre o el lema en content/textos/sitio.md, cambiarlos aquí también y volver a correr.
# Uso: scripts/og-image.sh   Requiere rsvg-convert, vips y python con fonttools y brotli
# (pip install fonttools brotli).
set -euo pipefail
cd "$(dirname "$0")/.."
export VIPS_WARNING=0
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT

# Las fuentes van en woff2; rsvg las necesita en TTF y registradas en fontconfig.
python3 - "$T" <<'EOF'
import sys
from fontTools.ttLib import TTFont
for name in ('sans', 'serif'):
    font = TTFont(f'public/fonts/ibm-plex-{name}-latin.woff2')
    font.flavor = None
    font.save(f'{sys.argv[1]}/plex-{name}.ttf')
EOF
cat > "$T/fonts.conf" <<EOF
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig><dir>$T</dir><cachedir>$T/cache</cachedir></fontconfig>
EOF
export FONTCONFIG_FILE="$T/fonts.conf"

vips copy public/stickers/logo.webp "$T/logo.png"
vips copy public/stickers/progcompuch.webp "$T/rana.png"

cat > "$T/og.svg" <<'EOF'
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
      <path d="M30 0H0V30" fill="none" stroke="#cfe0f0" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="#fdfcf8"/>
  <rect width="1200" height="630" fill="url(#grid)" opacity="0.7"/>
  <line x1="62" y1="0" x2="62" y2="630" stroke="#e0525b" stroke-width="2.5" opacity="0.75"/>

  <image href="logo.png" x="96" y="58" width="96" height="96" transform="rotate(-6 144 106)"/>
  <text x="206" y="122" font-family="IBM Plex Serif SemiBold" font-weight="600" font-size="48" fill="#1c2530" letter-spacing="-1">progcomp</text>
  <text x="452" y="121" font-family="IBM Plex Sans" font-weight="600" font-size="20" fill="#5f6b78" letter-spacing="4">UCHILE</text>

  <text font-family="IBM Plex Sans" font-weight="600" font-size="92" fill="#1c2530" letter-spacing="-2.5">
    <tspan x="100" y="300">Programación</tspan>
  </text>
  <rect x="94" y="340" width="512" height="62" rx="3" fill="#a6d8fa" transform="rotate(-1 350 371)"/>
  <text font-family="IBM Plex Sans" font-weight="600" font-size="92" fill="#2f6ea5" letter-spacing="-2.5">
    <tspan x="100" y="396">Competitiva</tspan>
  </text>

  <text x="100" y="476" font-family="IBM Plex Sans" font-weight="400" font-size="34" fill="#3b4754">Todo sobre ProgComp en la UChile.</text>
  <text x="100" y="566" font-family="IBM Plex Sans" font-weight="600" font-size="26" fill="#2f6ea5">uchile.progcomp.cl</text>

  <image href="rana.png" x="770" y="170" width="380" height="380" transform="rotate(8 960 360)"/>
</svg>
EOF

rsvg-convert "$T/og.svg" -o "$T/og.png"
vips copy "$T/og.png" "public/og.png[compression=9,strip]"
echo "public/og.png"
