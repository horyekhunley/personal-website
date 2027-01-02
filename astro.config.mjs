import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://mahbubbello.com',
  build: {
    format: 'file',
  },
  trailingSlash: 'ignore',
});
