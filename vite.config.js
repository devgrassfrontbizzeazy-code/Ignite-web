import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const isLoopbackUrl = (value = '') =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(value).trim())

const readEnvFile = (filePath) => {
  if (!fs.existsSync(filePath)) return {}
  const result = {}
  for (const rawLine of fs.readFileSync(filePath, 'utf-8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const idx = line.indexOf('=')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    const val = line.slice(idx + 1).trim().replace(/^(['"])(.*)\1$/, '$2')
    result[key] = val
  }
  return result
}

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
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendTarget = env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
  const siteUrl = resolveSiteUrl(env)
  const define = {
    'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
  }

  if (command === 'build') {
    const nonLocalProdEnv = {
      ...readEnvFile(path.resolve(process.cwd(), '.env')),
      ...readEnvFile(path.resolve(process.cwd(), `.env.${mode}`)),
      ...process.env,
    }
    const resolveProdUrl = (key, fallback = '') => {
      const candidates = [env[key], nonLocalProdEnv[key], fallback]
      for (const candidate of candidates) {
        if (candidate && !isLoopbackUrl(candidate)) {
          return String(candidate).trim()
        }
      }
      return ''
    }

    define['import.meta.env.VITE_BACKEND_URL'] = JSON.stringify(
      resolveProdUrl('VITE_BACKEND_URL', 'https://ignite-backend-8t7z.onrender.com')
    )
    define['import.meta.env.VITE_API_URL'] = JSON.stringify(
      resolveProdUrl('VITE_API_URL', '')
    )
  }

  return {
    plugins: [react()],
    define,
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
