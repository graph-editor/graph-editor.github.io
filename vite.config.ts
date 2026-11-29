import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Inlines the single built CSS stylesheet directly into index.html to eliminate
 * render-blocking stylesheet requests and flatten the critical request chain.
 */
function inlineBuiltCss(): Plugin {
  return {
    name: 'inline-built-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        let nextHtml = html;
        for (const [fileName, asset] of Object.entries(ctx.bundle)) {
          if (asset.type === 'asset' && fileName.endsWith('.css')) {
            const escapedPath = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const linkRegex = new RegExp(
              `<link\\s+[^>]*href=["'](?:\\.\\/|\\/)?${escapedPath}["'][^>]*>`,
              'i'
            );
            if (linkRegex.test(nextHtml)) {
              const cssText = typeof asset.source === 'string'
                ? asset.source
                : new TextDecoder().decode(asset.source);
              nextHtml = nextHtml.replace(linkRegex, `<style>${cssText}</style>`);
              delete ctx.bundle[fileName];
            }
          }
        }
        return nextHtml;
      },
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), inlineBuiltCss()],
  build: {
    sourcemap: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 20 },
            { name: 'ui-icons', test: /node_modules[\\/]lucide-react[\\/]/, priority: 15 },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
