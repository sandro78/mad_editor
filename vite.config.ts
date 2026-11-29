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
          entryFileNames: '[name].js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          assetFileNames: '[name][extname]',
        },
      },
    } : undefined,
  }
})
