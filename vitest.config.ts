import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: {
    __CSS__: JSON.stringify('.rr-flex{display:flex}'),
    __SITE__: JSON.stringify('https://example.github.io/reddit-restyle'),
    __BUNDLED_VERSION__: JSON.stringify('0.3.13'),
  },
});
