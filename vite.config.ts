import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Site source lives in app/, not src/ (same convention as Guacdoodle).
// Base '/' for an apex/custom domain; set DEPLOY_BASE=/repo/ for GitHub Pages.
export default defineConfig({
  base: process.env.DEPLOY_BASE ?? '/',
  plugins: [react()],
  server: { port: 5175 },
  // three is only imported on demand (Jaylien); pre-bundle it so dev doesn't reload on the first ship click
  optimizeDeps: { include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js'] },
})
