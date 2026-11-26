# PresyoKomunidad: Architecture and Documentation
(If your instructor gave a documentation template, copy these sections into that template.)

## 1. System overview and architecture
React SPA (Vite) → REST/JSON over HTTP with JWT → Express API (routes → middleware → services → mysql2 parameterized SQL) → MySQL. Optional SMTP email.
Coverage: Batangas City, Batangas only (`coverage_areas.is_enabled`).

## 2. Roles and permissions
| Role | Can do |
|---|---|
| Consumer / public | Browse, compare, history, analytics, budget calculator, directory (approved data only) |
| Store representative | Submit prices for **their own** establishment only (establishment comes from the account, not the request); view own submissions, statuses, rejection reasons, approved listings |
| Administrator | Everything above + users, establishments, commodities, approve/reject (with reason), history view, reports (CSV/PDF), logs, settings, demo-data removal |

## 3. Entity relationship diagram
```mermaid
erDiagram
  roles ||--o{ users : has
  establishments ||--o{ users : "assigned to (store reps)"
  coverage_areas ||--o{ barangays : contains
  barangays ||--o{ establishments : locates
  commodity_categories ||--o{ commodities : groups
  commodities ||--o{ commodity_variants : "specification + unit"
  commodity_variants ||--o{ price_submissions : priced_in
  establishments ||--o{ price_submissions : submits
  users ||--o{ price_submissions : "submitted_by / reviewed_by"
  price_submissions ||--o| approved_prices : "latest approved"
  price_submissions ||--o| price_history : "every approved observation"
  users ||--o{ activity_logs : performs
```

## 4. Data flow (price submission to analytics)
```mermaid
flowchart LR
  R[Store rep] -->|POST /price-submissions + JWT| API
  API -->|validate, force own establishment| DB[(MySQL: PENDING)]
  A[Admin] -->|PATCH approve / reject| API
  API -->|transaction| H[price_history append]
  API --> P[approved_prices upsert]
  P --> C[Compare + Budget]
  H --> T[History + Analytics + Reports]
  API --> E[Email if SMTP set]
```
Approval runs in one DB transaction: status update + history insert + current-price upsert. Pending and rejected rows never reach public endpoints.

## 5. Key integrity rules
- Variants (specification + unit) are the unit of comparison; prices are never compared across variants.
- `price_history` is append-only; an older observation never replaces a newer current price.
- Percentage change = ((current − previous) / previous) × 100, `N/A` when previous is 0 or missing; no trend claimed with < 2 observations (< 3 periods warned on the history page).
- Missing price = "Unavailable", never 0; budget totals compare only stores that price every item.
- Demo data flagged `is_demo`, labeled in UI, removable.

## 6. Security
bcrypt password hashing, JWT auth, role middleware on every protected route, parameterized SQL, server-side validation, helmet, centralized error handler (no stack traces or secrets in responses), activity log, duplicate-submission guard.

## 7. Test checklist (mark results during your own testing)
| # | Test | Result |
|---|---|---|
| 1 | Consumer browses/searches catalog |  |
| 2 | Compare shows only approved prices, lowest flagged |  |
| 3 | Store rep submits, row is PENDING |  |
| 4 | Rep cannot submit/see another store's data |  |
| 5 | Admin approves: appears in compare, history, analytics, report |  |
| 6 | Admin rejects with reason; rep sees reason |  |
| 7 | % change correct (e.g. 50 → 55 = +10%) |  |
| 8 | Analytics filters change charts; empty filters show empty states |  |
| 9 | Budget totals correct; missing price shows Unavailable |  |
| 10 | Weekly/monthly report, CSV and PDF download |  |
| 11 | Consumer opening /admin or calling admin API gets 403 |  |
| 12 | Invalid input (negative price, future date, blank fields) rejected |  |
| 13 | Mobile layout (browser device toolbar) |  |

## 8. 10-minute demo flow (3 presenters)
1. Member A (3 min): problem, Batangas City scope, objectives, home page, catalog, compare, budget calculator.
2. Member B (4 min): log in as store rep, submit a price; log in as admin, approve it; show it in compare, history, then analytics and a CSV/PDF report.
3. Member C (3 min): architecture and ERD, data flow, JWT/roles, tech stack, demo-data labeling and limitations.
