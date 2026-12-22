# ValueCustomer deployment

The frontend is a Vite single page app. Deploy it as a Vercel project with
`frontend` as its root directory. The Django API is deployed separately on
Render; Vite embeds the API URL at build time.

## Vercel project settings

- Framework preset: **Vite**
- Root directory: **frontend**
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`
- Node.js version: 22.x (or newer supported by the selected Vite version)

Add these project environment variables for **Production**, **Preview**, and
**Development** as appropriate:

| Name | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://valuecustomer-api.onrender.com/api/auth/` (replace with your Render service URL) |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional browser key restricted to your Vercel domains; leave unset if maps autocomplete is not needed |

Redeploy after changing environment variables. The Vercel rewrite in
`vercel.json` serves `index.html` for client-side routes such as `/login` and
`/dashboard`.

## Render and CORS

The repository-root `render.yaml` defines a Django web service and managed
PostgreSQL database. Create the Blueprint from that file, or use the equivalent
settings below. Once Vercel gives you a domain, set the Render variables
`CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` to that origin, including
`https://` and with no trailing slash. For example:

```text
CORS_ALLOWED_ORIGINS=https://your-project.vercel.app
CSRF_TRUSTED_ORIGINS=https://your-project.vercel.app
```

For a custom Vercel domain, list both origins separated by commas. The Render
service URL must also be in `ALLOWED_HOSTS`; the Blueprint currently sets
`valuecustomer-api.onrender.com`, so update it if Render assigns a different
service name. Use a separate `SECRET_KEY` for production. Never commit secret
values.

The frontend can be deployed first to learn its Vercel URL. Add that URL to
Render, then set the final Render service URL in Vercel and redeploy the
frontend. Render's `preDeployCommand` applies Django migrations before each
new service version starts. The tracked `frontend/.env` is only a local
development default; Vercel project variables override it at build time.

## Production database note

Use the managed PostgreSQL database in `render.yaml`; the default SQLite
database is for local development only. Copy any data you need from local
SQLite separately before launch. Render's free database tier is not suitable
for persistent production data; choose a paid database plan for production.
