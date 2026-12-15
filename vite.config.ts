import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { stripCarbonRemoteFonts } from './vite/strip-remote-fonts';

export default defineConfig({
  plugins: [stripCarbonRemoteFonts(), svelte()]
});
