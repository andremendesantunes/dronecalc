import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Served from https://andremendesantunes.github.io/dronecalc/ on GitHub Pages.
export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/dronecalc/' : '/',
  plugins: [react()],
})
