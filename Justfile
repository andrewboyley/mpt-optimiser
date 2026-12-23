install:
    IBM_TELEMETRY_DISABLED=true npm ci --ignore-scripts

dev:
    netlify dev --no-open --command "npm run dev" --target-port 5173

openspec:
    OPENSPEC_TELEMETRY=0 npm run docs:openspec

verify:
    npm run verify

browser:
    npm run test:browser

demo:
    node scripts/demo-capture.mjs
    cd docs/demo && npx hyperframes@0.10.65 render --format gif --fps 15 --gif-loop 0 --output ../images/demo.gif
