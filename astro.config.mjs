import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://elizen.me',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      i18n: { defaultLocale: 'zh-CN', locales: { 'zh-CN': 'zh-CN' } },
      filter: (page) => !page.includes('/404'),
    }),
  ],
  markdown: {
    shikiConfig: { themes: { light: 'github-light', dark: 'vitesse-dark' }, wrap: true },
  },
  build: { format: 'directory', inlineStylesheets: 'always' },
});
