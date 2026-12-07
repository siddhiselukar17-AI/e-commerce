# Mauli Car World — website

The public storefront. Static site (Vite + React); no server or database of its own.

Products and categories come from the live CRM's public feed
(`/api/public/website/*` on https://crm.maulicardecor.com). Staff choose which
products appear from the CRM's Website Products page. "Login" links go to the CRM.

Business details (name, phone, WhatsApp, locations) live in `client/src/config/business.ts`.

## Develop

```bash
npm install
npm run dev
```

Set `VITE_CRM_URL` (e.g. in `.env`) to point at a different CRM instance.

## Deploy (Coolify)

1. New Resource → Public/Private Repository → pick this repo and branch.
2. Build Pack: **Dockerfile**. Ports Exposes: **80**.
3. Optional: add `VITE_CRM_URL` and tick **Build Variable** (it is baked in at build time).
   Leave it unset to use https://crm.maulicardecor.com.
4. Set the domain (e.g. `https://maulicardecor.com`) and Deploy.

The image builds the site with Node and serves `dist/` with nginx (`nginx.conf`).
