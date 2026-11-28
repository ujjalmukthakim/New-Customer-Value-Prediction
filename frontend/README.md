# ValueCustomer

ValueCustomer is a branch based customer value application. It has a React
frontend and a Django REST Framework backend.

## Features

- Customer registration and sign in
- Role specific dashboards for customers, employees, managers, and directors
- Employee customer creation and sale recording
- Customer lifetime spend, rank, and purchase history
- Branch product prices and daily profit reports
- Director reports for branch profit and top selling products

## Requirements

- Node.js and npm
- Python 3.10 or newer
- The Python packages listed in `backend/requirements.txt` (if available)

## Run the backend

```sh
cd backend
python -m pip install Django djangorestframework djangorestframework-simplejwt django-cors-headers
python manage.py migrate
python manage.py runserver
```

The API is served under `/api/auth/`. Create branches, products, staff users,
and initial branch prices through Django admin before using the dashboards.

## Run the frontend

In another terminal:

```sh
cd frontend
npm install
npm run dev
```

The frontend API client uses the Vite environment variable
`VITE_API_BASE_URL` when provided. Set it to the backend API origin in your
local `.env` file if the backend does not run at the configured default.

## User roles

- Customers can view their profile and purchase history.
- Employees can create customer accounts and record sales.
- Managers can see their assigned branch report and update its product prices.
- Directors can view daily profit across branches and top selling products.

New customer registrations are inactive until an administrator activates them.

## Development checks

```sh
cd frontend
npm run lint
npm run build

cd ../backend
python manage.py check
python manage.py test
```

## Before production

Configure a production secret key, allowed hosts, database, HTTPS, and a
production frontend origin. Review Django's deployment checklist and set
`DEBUG` to `False`. The current local SQLite database and Django development
server are intended for development.
