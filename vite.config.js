import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base absoluta: la app también se sirve en /dia/<fecha>, y con rutas
// relativas los assets se buscarían en /dia/assets.
// Puerto 5186: del 5173 al 5185 los usan el shell y las otras mini-apps.
export default defineConfig({
  base: '/',
  plugins: [react()],
  server: { port: 5186, strictPort: true },
  preview: { port: 5186 },
})
