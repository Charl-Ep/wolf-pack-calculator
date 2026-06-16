import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function escapeInlineClosingTag(content: string, tagName: string) {
  return content.replaceAll(`</${tagName}`, `<\\/${tagName}`);
}

function inlineSingleFileAssets(): Plugin {
  return {
    name: 'inline-single-file-assets',
    enforce: 'post',
    generateBundle(_, bundle) {
      const htmlEntry = bundle['index.html'];

      if (
        htmlEntry === undefined ||
        htmlEntry.type !== 'asset' ||
        typeof htmlEntry.source !== 'string'
      ) {
        throw new Error('Expected build bundle to contain index.html as a string asset.');
      }

      let html = htmlEntry.source;

      for (const entry of Object.values(bundle)) {
        if (entry.type === 'chunk' && entry.fileName.endsWith('.js')) {
          const scriptTag = `<script type="module" crossorigin src="./${entry.fileName}"></script>`;
          const code = escapeInlineClosingTag(entry.code, 'script');
          html = html.replace(scriptTag, () => `<script type="module">${code}</script>`);
          delete bundle[entry.fileName];
        }

        if (entry.type === 'asset' && entry.fileName.endsWith('.css')) {
          if (typeof entry.source !== 'string') {
            throw new Error(`Expected ${entry.fileName} to be emitted as a string CSS asset.`);
          }

          const linkTag = `<link rel="stylesheet" crossorigin href="./${entry.fileName}">`;
          const styles = escapeInlineClosingTag(entry.source, 'style');
          html = html.replace(linkTag, () => `<style>${styles}</style>`);
          delete bundle[entry.fileName];
        }
      }

      htmlEntry.source = html;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), inlineSingleFileAssets()],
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
