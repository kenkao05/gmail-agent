import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy Anthropic API calls through Vite to avoid CORS errors in the browser.
    // The browser calls /api/anthropic → Vite forwards to https://api.anthropic.com/v1/messages
    proxy: {
      '/api/anthropic': {
        target: 'https://api.anthropic.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/anthropic/, '/v1/messages'),
      },
    },
  },
})
