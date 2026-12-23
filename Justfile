install:
    IBM_TELEMETRY_DISABLED=true npm ci --ignore-scripts
    scripts/install-lychee.sh

dev:
    npm run dev:netlify

openspec:
    OPENSPEC_TELEMETRY=0 npm run docs:openspec

verify:
    npm run verify

browser:
    npm run test:browser

demo:
    node scripts/demo-capture.mjs
    cd docs/demo && npx hyperframes@0.10.65 render --format gif --fps 15 --gif-loop 0 --output ../images/demo.gif

# Render the README's Mermaid diagrams to PNG and print their paths.
diagram:
    #!/usr/bin/env bash
    set -euo pipefail
    out=$(mktemp -d)
    node -e 'console.log(JSON.stringify({ executablePath: require("playwright").chromium.executablePath(), args: ["--no-sandbox"] }))' > "$out/puppeteer.json"
    PUPPETEER_SKIP_DOWNLOAD=1 npx -y @mermaid-js/mermaid-cli@11 -p "$out/puppeteer.json" -i README.md -o "$out/diagram.png" -w 1000 -b white
    ls "$out"/*.png
