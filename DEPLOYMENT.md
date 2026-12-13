# Value Customer

Branch based retail storefront and operations workspace built with React/Vite and Django REST Framework.

## Run locally

Terminal 1:

```sh
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Terminal 2:

```sh
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend proxies `/api` to Django locally.

For map search and selecting pins, create a Google Maps browser key, enable Maps JavaScript API, Places API (New), and Geocoding API, then put it in `frontend/.env.local`:

```env
VITE_GOOGLE_MAPS_API_KEY=your-browser-key
```

Restart Vite after adding the key. Without one, the app still shows a Google Maps preview and allows the customer to enter an address and coordinates or use device location.

Create a director through Django admin or `createsuperuser`, then create branches, assign managers/employees to branches, add catalog products and configure initial branch stock/prices. Django admin is at `/admin/`.

The local database includes demo customers, ranked profiles, sample products, stocked branches, and customer location clusters for the director market report. Demo sign-ins: `demo.customer@example.com` / `DemoCustomer123!`, `sample.employee@example.com` / `SamplePass123!`, `sample.manager@example.com` / `SamplePass123!`, and `sample.director@example.com` / `SamplePass123!`.

## Deploy backend to Render

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository. Render reads the repository-root `render.yaml`; it creates the Django API from `backend` and provisions PostgreSQL.
3. After the first deploy, open the API service environment settings. Set `CORS_ALLOWED_ORIGINS` to the exact Vercel site origin, for example `https://valuecustomer.vercel.app`, and `CSRF_TRUSTED_ORIGINS` to the same origin. Set `ALLOWED_HOSTS` to the Render API host (the blueprint has the default value).
4. Deploy the API again after changing the allowed origins. The initial migration runs from the Render build command.
5. Use Render shell or Django admin to create the first director account and set up branches, staff, prices, and inventory.

The generated Django secret stays in Render environment variables. Never commit production secrets. `DATABASE_URL` is provided by the Render PostgreSQL resource. WhiteNoise serves Django admin static files in production.

## Deploy frontend to Vercel

1. In Vercel, import the same GitHub repository.
2. Set **Root Directory** to `frontend`. Vercel detects Vite; use `npm run build` and `dist` if it asks for build settings.
3. Add `VITE_API_BASE_URL` with the full API URL, for example `https://valuecustomer-api.onrender.com/api/auth/`.
4. Add `VITE_GOOGLE_MAPS_API_KEY` as a Vercel environment variable. Restrict the browser key to your Vercel domains and the Google Maps JavaScript, Places (New), and Geocoding APIs.
5. Deploy. `frontend/vercel.json` rewrites client-side routes to the React app.
6. Copy the Vercel production origin into the Render CORS and CSRF environment variables above, then redeploy the API.

## Roles and inventory

- Customers browse the active catalog, place orders, and review lifetime value and purchase history. Checkout selects an active branch that can fulfill every line and decrements its inventory in a transaction.
- Employees record branch counter sales. Counter sales also decrement stock.
- Managers configure branch pricing and opening stock, view reorder levels, and record positive or negative stock movements with a reason and note.
- Directors manage the product catalog and review branch performance, low stock, top products, and daily profit to inform expansion planning.
- Customers can save a map-based primary address. Directors see aggregated customer markets, purchases, local branch proximity, and suggested underserved areas; they do not receive individual home addresses in the market report.

Orders are recorded as completed sales; payment processing, shipping, refunds, product imagery, and user-facing delivery tracking are not configured in this starter.
