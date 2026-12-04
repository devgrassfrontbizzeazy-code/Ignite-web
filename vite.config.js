import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function resolveSiteUrl(env) {
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : ''
  const vercelPreview = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : ''

  return (
    env.VITE_SITE_URL ||
    process.env.VITE_SITE_URL ||
    vercelProd ||
    process.env.URL ||
    process.env.RENDER_EXTERNAL_URL ||
    vercelPreview ||
    'https://ignite.com'
  ).replace(/\/+$/, '')
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendTarget = env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
  const siteUrl = resolveSiteUrl(env)

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
