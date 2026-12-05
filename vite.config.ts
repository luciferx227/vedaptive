import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Site source lives in app/, not src/ (same convention as Guacdoodle).
// Base '/' for an apex/custom domain; set DEPLOY_BASE=/repo/ for GitHub Pages.
export default defineConfig({
  base: process.env.DEPLOY_BASE ?? '/',
  plugins: [react()],
  server: { port: 5175 },
})
