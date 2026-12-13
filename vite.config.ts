import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const confluence = mode === 'confluence'
  return {
    base: confluence ? './' : '/',
    plugins: [react()],
    build: confluence ? {
      outDir: 'confluence-plugin/src/main/resources/static',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          view: 'src/confluence/view.tsx',
          editor: 'src/confluence/editor.tsx',
          'macro-browser': 'src/confluence/macroBrowser.ts',
        },
        output: {
          // Confluence exposes Almond's global AMD `define`.  Some Mermaid
          // dependencies are UMD bundles and otherwise detect it while they
          // are evaluated from our ES modules, producing anonymous AMD module
          // registrations (which Almond rejects).  Shadow it per chunk so
          // those libraries take their normal browser/global branch instead.
          banner: 'var define;',
          entryFileNames: '[name].js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          assetFileNames: '[name][extname]',
        },
      },
    } : undefined,
  }
})
