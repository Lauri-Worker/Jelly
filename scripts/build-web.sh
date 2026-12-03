#!/usr/bin/env bash
# Baut die Browser-Version (ohne Server) nach "$OUT"/ – z. B. zum Veröffentlichen als Claude-Artefakt.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-dist-web}"
rm -rf "$OUT" && mkdir -p "$OUT/lib" "$OUT/vendor"
cp public/style.css public/app.js public/extract-web.js public/logo.svg public/manifest.webmanifest "$OUT"/
mkdir -p "$OUT/icons" && cp public/icons/*.png "$OUT"/icons/
cp public/backend-web.js "$OUT"/backend.js
cp lib/options.js lib/prompt.js lib/fallback.js lib/pptx.js "$OUT"/lib/
cp node_modules/pptxgenjs/dist/pptxgen.bundle.js node_modules/mammoth/mammoth.browser.min.js \
   node_modules/pdfjs-dist/build/pdf.min.js node_modules/pdfjs-dist/build/pdf.worker.min.js "$OUT"/vendor/
# index.html: Bibliotheken einbinden (pdf.worker als Skript = läuft ohne separaten Worker)
sed 's#<script src="app.js" type="module"></script>#<script src="vendor/pptxgen.bundle.js"></script>\n<script src="vendor/mammoth.browser.min.js"></script>\n<script src="vendor/pdf.min.js"></script>\n<script src="vendor/pdf.worker.min.js"></script>\n<script src="app.js" type="module"></script>#' public/index.html > "$OUT"/index.html
# Versionskennung an alle Dateien hängen, damit Browser nach einem Update nicht die alte Version aus dem Cache zeigen
V="$(date +%Y%m%d%H%M%S)"
perl -pi -e "s/(from\s+'\.[^']+\.js)'/\$1?v=$V'/g" "$OUT"/*.js "$OUT"/lib/*.js
perl -pi -e "s/(src|href)=\"((?:vendor\/)?[\w.-]+\.(?:js|css))\"/\$1=\"\$2?v=$V\"/g" "$OUT"/index.html
echo "$OUT gebaut (Version $V)"
