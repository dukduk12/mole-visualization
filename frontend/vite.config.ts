import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { events: 'events/' } },
  server: { proxy: { '/api/molecules/quantum': 'http://localhost:8001', '/api': 'http://localhost:8000' } },
})
