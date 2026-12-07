# House Construction Expense Tracker

A PWA for a family to record and track every expense of building a house: shared projects,
roles, budgets, vendors, receipts, reports (Excel/PDF), and offline entry with automatic sync.
Built from `../plan.md`.

## Run locally

```bash
npm install
cp .env.example .env.local      # then set AUTH_SECRET (npx auth secret)
npm run dev                     # http://localhost:3000
```

Needs MongoDB: local (`mongodb://127.0.0.1:27017/house-expenses`) or an Atlas URI in `MONGODB_URI`.

Optional:
- **Google login**: set `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`. The button only appears when they are set.
- **Receipt uploads**: set the three `CLOUDINARY_*` keys. Without them, attaching a receipt shows a "not set up" message; everything else works.

The service worker is disabled in `next dev`. To try offline mode and installation, run `npm run build && npm start`.

## Scripts

| | |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Vitest unit tests (money maths, roles, validation) |
| `npm run lint` | ESLint |
| `npm run icons` | Regenerate PWA icons |

## Layout

- `app/api/**`: route handlers. Each one checks: logged in → member of the project → role allows the action.
- `lib/services/`: expense queries, stats aggregation, reports. `lib/export/`: Excel and PDF.
- `lib/money.ts`: amounts are integer **paise** everywhere. Convert only at input and display.
- `lib/permissions.ts`: role rules shared by server (enforced) and UI (hides buttons).
- `lib/offline/`: IndexedDB queue. `components/sync-manager.tsx` uploads it to `/expenses/sync`; sync is idempotent on `clientId`.
- `app/sw.ts`: Serwist service worker (app shell plus network-first cache of API GETs).

## Notes / limits

- Invites are share links (WhatsApp/SMS/email). No email service is wired up.
- The rate limiter is in-memory, per server instance. Use Redis (e.g. Upstash) if you need a global limit on Vercel.
- The PDF uses "Rs." because the built-in PDF fonts have no ₹ glyph. Excel and the app use ₹.
- Logging out clears cached data and unsynced offline expenses from the device. The app warns first if any are unsynced.
