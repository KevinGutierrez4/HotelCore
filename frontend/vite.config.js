import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const API = 'http://localhost:5080'

// En desarrollo, Vite reenvía /api, /hubs (WebSocket) y /uploads al backend .NET.
// Así el frontend usa rutas relativas y la cámara (escáner QR) funciona en localhost.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': API,
      '/uploads': API,
      '/hubs': { target: API, ws: true },
    },
  },
})
