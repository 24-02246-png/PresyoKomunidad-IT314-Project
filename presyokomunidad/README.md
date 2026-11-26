# PresyoKomunidad
Community commodity price monitoring and comparison for **Batangas City, Batangas** (React + Node/Express + MySQL, JWT, role-based access, Chart.js, CSV/PDF reports).

## 1. What to install (once)
1. **VS Code**: https://code.visualstudio.com
2. **Node.js LTS (v18 or newer)**: https://nodejs.org  (check: `node -v`)
3. **MySQL 8**: MySQL Installer (https://dev.mysql.com/downloads/installer/) or XAMPP/MariaDB. Remember the `root` password you set. Make sure MySQL is **running**.

## 2. Open the project
VS Code > File > Open Folder > choose `presyokomunidad`. Open a terminal with **Terminal > New Terminal** (you will use two terminals).

## 3. Backend (Terminal 1)
```bash
cd server
npm install
copy .env.example .env        # Windows (macOS/Linux: cp .env.example .env)
```
Open `server/.env` and set `DB_PASSWORD` (your MySQL root password) and a long random `JWT_SECRET`. Then:
```bash
npm run setup                 # creates the database, tables, Batangas City data, DEMO data and demo accounts
npm run dev                   # API on http://localhost:5000  (check http://localhost:5000/api/health)
```
Leave this terminal running.

## 4. Frontend (Terminal 2)
```bash
cd client
npm install
npm run dev                   # open http://localhost:5173
```

## 5. Demo accounts (created by `npm run setup`)
| Role | Email | Password |
|---|---|---|
| Administrator | admin@presyokomunidad.test | Admin@12345 |
| Store representative (DEMO Grocery B) | store@demo.test | Store@12345 |
| Consumer | consumer@demo.test | Consumer@12345 |

Change these passwords before any real use. New sign-ups are always consumers; an admin promotes a user to store representative and assigns an establishment (Admin > Users).

## 6. Troubleshooting
- **Cannot connect to MySQL / ECONNREFUSED**: start the MySQL service; check `DB_HOST/DB_USER/DB_PASSWORD` in `server/.env`.
- **Access denied for user root**: wrong `DB_PASSWORD`.
- **Port 5000 or 5173 busy**: change `PORT` in `server/.env` (and the proxy target in `client/vite.config.js`).
- **Blank charts or "Failed to fetch"**: the API terminal must be running.
- To reset all data: run `npm run setup` again in `server` (it drops and recreates the tables).
- Optional: you can instead run `database/schema.sql` in MySQL Workbench, but demo data and accounts come from `npm run setup`.

## 7. Data integrity notes
- Coverage is **Batangas City only** (`coverage_areas`). Only registered, active establishments appear.
- All seeded stores, users and prices are **DEMO DATA** (`is_demo = 1`, labeled "DEMO" in the UI). They are not real participants or verified prices. Remove them in Admin > System settings > Remove all demo data.
- Barangay names are seeded **unverified**. Check them against the official city list, then mark each verified in Admin > System settings.
- Email: sends only if `SMTP_*` is set in `.env`; otherwise the email log shows `not_configured` and nothing is claimed as sent.

## 8. Structure
```
database/schema.sql            tables, constraints, base reference data
server/src/{config,middleware,routes,services,utils}
server/scripts/setup.js        DB creation + demo seed
client/src/{api,components,context,pages,styles}
docs/ARCHITECTURE.md           architecture, ERD, data flow, security, test checklist, demo script
```
