import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  //base: process.env.NETLIFY ? '/' : '/Sistema-Web-de-Librer-a-Digital-de-Novelas-Visuales-Interactivas/'
})
