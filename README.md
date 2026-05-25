<div align="center">

# 💧 Al-Ahqaf Isi Ulang

### Pemesanan Air Galon Online — Cloudflare Workers + D1

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

</div>

---

## 🎯 Apa Ini

Sistem pemesanan air galon isi ulang untuk **Depot Al-Ahqaf**. Customer bisa pesan via web, kalkulasi ongkir berdasarkan jarak (Leaflet + Haversine), checkout langsung ke WhatsApp depot.

## ✨ Features

- 📍 **Lokasi pickup** dengan map interaktif (Leaflet + OpenStreetMap)
- 💰 **Auto-calculate ongkir** berdasarkan jarak ke depot
- 🚚 **Free ongkir radius 2 km**, jangkauan max 20 km
- 📱 **Checkout via WhatsApp** dengan pesan otomatis terstruktur
- 🔐 **Admin panel** dengan JWT auth untuk monitoring orders
- 💾 **Cloudflare D1** sebagai database (SQLite-as-a-service)
- ⚡ **Edge-deployed** via Cloudflare Workers (low latency Indonesia)

## 🏗️ Arsitektur

```
┌────────────────┐      ┌──────────────────┐      ┌─────────────┐
│  index.html    │─────▶│ Cloudflare Pages │─────▶│  D1 (SQLite)│
│  (customer)    │      │   /functions/    │      │   orders    │
└────────────────┘      └──────────────────┘      └─────────────┘
                                │
                                ▼
                        ┌─────────────────┐
                        │  WhatsApp API   │
                        │  (depot owner)  │
                        └─────────────────┘
```

## 📂 Struktur

```
galon-alahqaf/
├── index.html          # landing page + order form
├── orders.html         # customer order history
├── admin/
│   └── index.html      # admin dashboard (JWT-gated)
├── app.js              # frontend logic (vanilla JS)
├── functions/
│   ├── _lib.js         # JWT verify, helpers
│   └── api/            # Cloudflare Functions endpoints
├── migrations/
│   └── 0001_init.sql   # D1 schema
├── assets/
│   └── logo.svg
└── wrangler.toml       # Cloudflare config
```

## 🚀 Deploy

### Prerequisites

```bash
npm install -g wrangler
wrangler login
```

### Setup D1 Database

```bash
# Create D1 database
wrangler d1 create galon-alahqaf

# Update wrangler.toml dengan database_id yang baru
# Run migration
wrangler d1 execute galon-alahqaf --file=./migrations/0001_init.sql
```

### Set JWT Secret

```bash
# Generate strong secret
openssl rand -hex 32

# Set as Cloudflare secret (NOT in wrangler.toml)
wrangler secret put JWT_SECRET
# (paste the secret when prompted)
```

### Configure Depot Info

Edit `wrangler.toml` `[vars]` section:

```toml
DEPOT_LAT = "-6.2000000"          # depot latitude
DEPOT_LNG = "106.8166667"         # depot longitude
DEPOT_NAME = "Depot Isi Ulang ..."
DEPOT_WA = "62812..."             # WhatsApp number (no + or 0 prefix)
DELIVERY_RADIUS_KM = "20"
ONGKIR_FREE_KM = "2"
ONGKIR_FLAT = "1000"              # IDR per km after free radius
```

### Deploy

```bash
wrangler deploy
# or for Pages:
wrangler pages deploy .
```

## 🛠️ Stack

- **Frontend:** Vanilla JS, Tailwind CSS (CDN), Leaflet.js
- **Backend:** Cloudflare Workers / Functions (JavaScript)
- **Database:** Cloudflare D1 (SQLite at edge)
- **Auth:** JWT (HS256) for admin panel
- **Maps:** Leaflet + OpenStreetMap tiles
- **Notification:** WhatsApp deep link (`wa.me/...`)

## 📋 API Endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/orders` | none | Create new order |
| GET | `/api/orders/:id` | none | Get order by ID |
| POST | `/api/auth/login` | none | Admin login → JWT |
| GET | `/api/admin/orders` | JWT | List all orders |
| PATCH | `/api/admin/orders/:id` | JWT | Update order status |

## 🔐 Security Notes

- JWT secret **must NEVER** be committed to git — use `wrangler secret put`
- D1 database isolated per environment (dev/prod)
- Admin password hashed with bcrypt (server-side)
- WhatsApp link uses encoded payload (URL-safe)

## 📝 License

MIT — see [LICENSE](LICENSE)

## 👤 Author

Built by **rifki0908** — Cutkin team
