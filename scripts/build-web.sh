#!/usr/bin/env bash
# Baut die Browser-Version (ohne Server) nach dist-web/ – z. B. zum Veröffentlichen als Claude-Artefakt.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist-web && mkdir -p dist-web/lib dist-web/vendor
cp public/style.css public/app.js public/extract-web.js dist-web/
cp public/backend-web.js dist-web/backend.js
cp lib/options.js lib/prompt.js lib/fallback.js lib/pptx.js dist-web/lib/
cp node_modules/pptxgenjs/dist/pptxgen.bundle.js node_modules/mammoth/mammoth.browser.min.js \
   node_modules/pdfjs-dist/build/pdf.min.js node_modules/pdfjs-dist/build/pdf.worker.min.js dist-web/vendor/
# index.html: Bibliotheken einbinden (pdf.worker als Skript = läuft ohne separaten Worker)
sed 's#<script src="app.js" type="module"></script>#<script src="vendor/pptxgen.bundle.js"></script>\n<script src="vendor/mammoth.browser.min.js"></script>\n<script src="vendor/pdf.min.js"></script>\n<script src="vendor/pdf.worker.min.js"></script>\n<script src="app.js" type="module"></script>#' public/index.html > dist-web/index.html
echo "dist-web/ gebaut"
