import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// O mesmo build atende GitHub Pages e polinizando.com/colmeia/.
// Mantém recursos e navegação dentro da pasta /colmeia/.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/colmeia/' : '/',
  plugins: [react()],
  server: { port: 3000 },
}))
