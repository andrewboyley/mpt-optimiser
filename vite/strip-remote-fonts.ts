import type { Plugin } from "vite";

// Carbon's released CSS declares IBM Plex faces that load from IBM's CDN.
// Plex Sans is bundled from @fontsource instead, so drop every remote face.
const remoteFontFace = /@font-face\{[^}]*url\(https?:\/\/[^}]*\}/g;

export const stripRemoteFonts = (css: string) => css.replace(remoteFontFace, "");

export const stripCarbonRemoteFonts = (): Plugin => ({
  name: "strip-carbon-remote-fonts",
  enforce: "pre",
  transform(code, id) {
    if (/carbon-components-svelte\/css\/[^/]+\.css$/.test(id.split("?")[0])) {
      return { code: stripRemoteFonts(code), map: null };
    }
  },
});
