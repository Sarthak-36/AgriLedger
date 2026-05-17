# AgriLedger

AgriLedger is a farm management web app for tracking farms, fertilizer inventory, farm records, purchases, reports, and activity history. It uses a React client, an Express API, and PostgreSQL for persistence.

## Features

- User registration and login with JWT authentication
- Multi-farm management with farm name, location, size, and crop type
- Farm record logging with date, water quantity, fertilizer usage, applied-by, and notes
- Decimal fertilizer quantities with compatible unit conversion:
  - `ltr` and `ml`
  - `kg` and `gm`
- Fertilizer inventory with stock, low-stock thresholds, supplier details, purchase history, edit, delete, and export
- Record editing with inventory stock adjustment
- Bin with restore and permanent delete behavior
- Saved applicator management
- Reports for fertilizer usage, cost per farm, most-used fertilizers, selected month, selected year, and custom date range
- Excel exports for logs, inventory, and reports
- Activity history for key user actions
- Responsive UI with a mobile navigation drawer

## Tech Stack

- Client: React, Vite, Tailwind CSS, Axios, React Router, Sonner
- Server: Node.js, Express, PostgreSQL, JWT, bcrypt
- Database: PostgreSQL

## Project Structure

```text
SmartFarming/
  client/      React + Vite frontend
  server/      Express + PostgreSQL backend
  README.md    Project documentation
```

## Prerequisites

- Node.js
- npm
- PostgreSQL database URL

## Environment Variables

Create `server/.env`:

```env
PORT=8080
DB_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
JWT_SECRET=replace_with_a_strong_secret
```

Optional client environment file: `client/.env`

```env
VITE_URL=http://localhost:8080/api
```

If `VITE_URL` is not set, the client defaults to `http://localhost:3000/api`.

## Installation

Install server dependencies:

```bash
cd server
npm install
```

Install client dependencies:

```bash
cd ../client
npm install
```

## Running Locally

Start the backend:

```bash
cd server
npm start
```

Start the client:

```bash
cd client
npm run dev
```

Open the Vite URL shown in the terminal, usually:

```text
http://localhost:5173
```

## Build

Build the client:

```bash
cd client
npm run build
```

## API Overview

Main API route groups:

- `/api/auth` - register and login
- `/api/user` - user profile
- `/api/farm` - farms and fields
- `/api/data` - farm records, edit, delete, bin, restore
- `/api/inventory` - fertilizer inventory, purchases, edit, delete
- `/api/applicator` - saved applied-by people
- `/api/activity` - activity history

## Notes

- The backend initializes required PostgreSQL tables on startup.
- Do not commit real database URLs or JWT secrets.
- Inventory cost reports depend on purchase history and opening stock cost.
