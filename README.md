# SEVEN HOMES

Resale units website for Taj City and Sarai.

- `/` — public sheet of available units (buyers).
- `/team` — full inventory sheet for the sales team (mark sold, edit, delete).
- `/add` — paste the message sent to the buyer; it is split into the sheet's columns, checked, then saved.

Runs on Cloudflare Workers with a D1 database (`DB`). Schema and the starting 29 units are in `migrations/`.

Cloudflare build settings:
- Build command: `npm run build`
- Deploy command: `npm run deploy` (applies new migrations, then deploys)
