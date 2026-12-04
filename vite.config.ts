import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const crossOriginIsolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  // GitHub Pages serves project sites under /<repo>/, while local dev and
  // the Cloudflare deployment (zonevm.btr.pm) are served from /.
  base: process.env.GITHUB_PAGES ? '/zone-vm/' : '/',
  plugins: [vue()],
  server: { headers: crossOriginIsolation },
  preview: { headers: crossOriginIsolation },
})
