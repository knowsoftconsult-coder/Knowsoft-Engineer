# The Knowsoft Engineer v2

Educational 3D building game for **7K Kids**.  
Build houses stage-by-stage, earn points, value & sell the finished building for cash, unlock higher levels, and buy credits with **Paystack** when needed.

**No password required.** Progress is saved automatically (localStorage + optional server).

## Features

- **Levels**
  - Level 1 – Bungalow
  - Level 2 – Two Storey (unlock ₦3,000)
  - Level 3 – Four Storey+ (unlock ₦8,000)

- **Stages per level**
  1. Foundation Digging  
  2. Concrete Pouring  
  3. Block Work  
  4. Slab / Decking (multi-storey)  
  5. Roofing (tiles or steel)  
  6. Doors & Windows  
  7. Painting & Finishing  

- Wrong material → building collapses → start again  
- Points at every correct stage  
- Final **valuation** → **Sell** → receive cash  
- Cash used to unlock next levels  
- **Buy Credits** via Paystack when cash is insufficient  

## Run locally

```bash
npm install
npm start
```

Open http://localhost:3000

## Railway deployment

1. Create a new Railway project from this folder (or connect the repo).
2. Set the environment variables listed below.
3. Deploy. Railway will run `npm start`.

### Railway Environment Variables

Copy and fill these in the Railway dashboard:

```
ADMIN_EMAIL=
ADMIN_PASSWORD=
ADMIN_USERNAME=
APP_BASE_URL=https://your-app.up.railway.app
APP_PUBLIC_URL=https://your-app.up.railway.app
CORS_ORIGIN=*
DATABASE_URL=
EMAIL_FROM=info@knowsoft.org.uk
FORCE_ADMIN_PASSWORD_CHANGE=true
JWT_SECRET=change-me-to-a-long-random-string-at-least-32-chars
MAIL_FROM=7K Kids <info@knowsoft.org.uk>
NODE_ENV=production
PAYSTACK_CURRENCY=NGN
PAYSTACK_PUBLIC_KEY=pk_live_xxxxxxxx
PAYSTACK_SECRET_KEY=sk_live_xxxxxxxx
PAYSTACK_WEBHOOK_SECRET=
PGSSL=true
PREMIUM_AMOUNT_SUBUNIT=50000
RESEND_API_KEY=
TOKEN_TTL_HOURS=72
TRIAL_MS=3600000
```

**Notes**

- `APP_PUBLIC_URL` / `APP_BASE_URL` must be the public HTTPS URL of the Railway service (used for Paystack callback).
- `PAYSTACK_PUBLIC_KEY` + `PAYSTACK_SECRET_KEY` are required for the “Buy Credits” flow.
- `PREMIUM_AMOUNT_SUBUNIT` is the amount in kobo (50000 = ₦500).
- This game itself does **not** require admin login or JWT for players – those variables are kept for compatibility with the main 7K Kids architecture.
- `DATABASE_URL` is optional for this standalone package (progress is stored in a local JSON file). You can later point it at the shared Postgres used by 7K Kids.

## Folder structure

```
knowsoft-engineer-v2/
├── package.json
├── server/
│   └── index.js          # Express + Paystack + guest progress
├── public/
│   ├── index.html
│   ├── css/styles.css
│   ├── js/game.js        # Three.js game + economy
│   └── assets/           # concept art
└── README.md
```

## Integration with main 7K Kids app

- Drop the `public` folder under `public/games/knowsoft-engineer/` or serve this service on its own subdomain.
- Guest ID is stored in `localStorage` (`ke-guest-id`). You can later map it to a real kid account.
- Score / cash / stars can be read from `/api/progress/load` and shown on the parent dashboard.

---

7K Kids • Learn • Play • Grow
