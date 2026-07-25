import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        benchmark: fileURLToPath(new URL('./benchmark.html', import.meta.url)),
      },
    },
  },
  server: {
    proxy: {
      '/pubchem-api': {
        target: 'https://pubchem.ncbi.nlm.nih.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/pubchem-api/, ''),
      },
      '/openai-api': {
        target: 'https://api.openai.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/openai-api/, ''),
      },
      '/disgenet-api': {
        target: 'https://www.disgenet.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/disgenet-api/, ''),
      },
    },
  },
})
