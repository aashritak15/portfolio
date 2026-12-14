// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // TODO: set to the production URL once deployed (used for canonical and OG URLs).
  // site: 'https://example.vercel.app',
  vite: {
    plugins: [tailwindcss()],
  },
});
