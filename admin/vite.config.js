import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Admin SPA ayrı port üzerinde çalışır (public frontend'e dokunmaz).
// Dev sırasında /api ve /uploads istekleri backend'e (4003) proxy'lenir.
// Not: 4000 portu bu makinede başka bir projeyle (wanexcrm) çakışıyor, bu yüzden 4003 seçildi.
export default defineConfig({
  base: '/ibtavyonetim/', // yayında: ibtav.org/ibtavyonetim
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': 'http://localhost:4003',
      '/uploads': 'http://localhost:4003',
      '/img': 'http://localhost:5173',
    },
  },
})
