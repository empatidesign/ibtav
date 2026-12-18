import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:4003', '/uploads': 'http://localhost:4003', '^/(sitemap\\.xml|robots\\.txt|llms(-full)?\\.txt|rss\\.xml)$': 'http://localhost:4003' } },
  build: {
    rollupOptions: {
      output: {
        // react/react-dom/react-router nadiren değişir; ayrı chunk'a alınca
        // tarayıcı uzun süreli cache'den yararlanır, app kodu güncellenince
        // kullanıcı sadece küçük chunk'ı yeniden indirir.
        manualChunks: { vendor: ['react', 'react-dom', 'react-router-dom'] },
      },
    },
  },
})
