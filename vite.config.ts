import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

function renameHtmlOutput(fileName: string): Plugin {
  return {
    name: 'rename-html-output',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];

      if (html === undefined || html.type !== 'asset') {
        throw new Error('Expected index.html in build output.');
      }

      html.fileName = fileName;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile(), renameHtmlOutput('wolf-pack-calculator.html')],
  build: {
    modulePreload: false,
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  test: {
    environment: 'node',
  },
});
