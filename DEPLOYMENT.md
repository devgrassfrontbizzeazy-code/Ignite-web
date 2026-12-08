# Ignite Web Deployment Guide

## 1. Environment Variables

Configure in Vercel (or static hosting) **Project Settings -> Environment Variables**:

- `VITE_BACKEND_URL` — Production backend root URL (e.g., `https://ignite-backend-8t7z.onrender.com`)
- `VITE_GOOGLE_MAPS_API_KEY` — HTTP-referrer-restricted Maps key for Field Sales maps

> [!IMPORTANT]
> `vite.config.js` automatically strips any loopback (`127.0.0.1` / `localhost`) `VITE_BACKEND_URL` or `VITE_API_URL` overrides during `vite build` (`npm run build`), so `.env.local` stays safe for `npm run dev` without leaking `127.0.0.1` into `dist/`. Still, use `.env.development.local` cleanly for local overrides and configure `VITE_BACKEND_URL` in Vercel Project Settings.

## 2. Build & Hosting Configuration

- **Framework Preset**: Vite
- **Install Command**: `npm ci`
- **Build Command**: `npm run build` (`vite build`)
- **Output Directory**: `dist`
- **SPA Routing**:
  - Vercel: `vercel.json` rewrites `/(.*)` -> `/index.html`
  - Netlify: `public/_redirects` rewrites `/* /index.html 200`

## 3. API & Auth Configuration

- `src/services/api/axios.js` resolves base URL via `VITE_API_URL` -> `VITE_BACKEND_URL` (`+ /api`) -> production fallback URL -> `/api` (proxied in dev via `vite.config.js`).
- Authenticated requests automatically attach `Authorization: Bearer <token>` and `X-Company-ID` (omitted on `/super-admin` and public endpoints).
- Refresh token flow hits `/api/auth/token/refresh/` on `401` and queues concurrent requests safely.

## 4. Deployment Order & Smoke Verification

1. Deploy `Ignite-backend` and verify migrations + `/health/` first.
2. Ensure backend `CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS` include the deployed frontend origin.
3. Deploy `Ignite-web` with `VITE_BACKEND_URL` set to the deployed backend URL.
4. Confirm in browser Network tab that API requests hit the production backend URL (zero `127.0.0.1` or `localhost` requests).
5. Smoke test login, Company Setup / Edit custom Industry field, Salary Structure create/edit, Draft Payroll calculate/save/finalize, Payslip PDF download, and Employee Self-Service `/my-payslips`.

## 5. Rollback

- Instant rollback in Vercel by promoting the previous successful production deployment from the Vercel Deployments dashboard.
