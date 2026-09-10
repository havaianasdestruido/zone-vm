import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const crossOriginIsolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  plugins: [vue()],
  server: { headers: crossOriginIsolation },
  preview: { headers: crossOriginIsolation },
})
