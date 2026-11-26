# PresyoKomunidad: Web-Based Community Commodity Price Monitoring and Comparison System with Business Analytics and System Integration

**Course:** IT 314 Web Systems and Technologies / System Integration and Architecture [edit]
**Group:** 7 , IT -3107
**Members:** ESTIVA, LORENZ DANIELL C. , JAMES LANDER A. SALAZAR , JAMES CARL DELGADO

## Project Overview
A full-stack web application built with **React, Node.js, Express.js and MySQL**, with JWT authentication, role-based access, and Chart.js analytics. It helps households in **Batangas City** compare approved prices of basic commodities across participating stores and public markets.

## Core Features
- **Public consumers:** browse the catalog, compare prices across stores, view price history and trends, use the household budget calculator, and see public analytics.
- **Store representatives:** submit commodity prices for their own establishment and track Pending, Approved or Rejected status.
- **Administrators:** approve or reject submissions, manage users, stores and commodities, view business analytics, and export weekly and monthly CSV and PDF reports.
- **Data integrity:** only approved prices are shown publicly, price history is never overwritten, and demo data is clearly labeled.

## Local Setup and Run
Requires Node.js 18+ and MySQL (XAMPP).

**Backend**
```
cd server
npm install
copy .env.example .env      (set DB_PASSWORD and JWT_SECRET)
npm run setup
npm run dev
```
**Frontend (second terminal)**
```
cd client
npm install
npm run dev
```
Open http://localhost:5173

## Default Demo Accounts
| Role | Email | Password |
|---|---|---|
| Administrator | admin@presyokomunidad.test | Admin@12345 |
| Store Representative | store@demo.test | Store@12345 |
| Consumer | consumer@demo.test | Consumer@12345 |

## Notes
Stores and prices created by `npm run setup` are **DEMO DATA**, not verified real-world prices. Coverage is limited to Batangas City, Batangas.
