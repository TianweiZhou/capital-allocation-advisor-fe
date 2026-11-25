# Capital Allocation Advisor (frontend)

Upload a startup's monthly history CSV and get a recommendation for next quarter's marketing budget move
(−40%, −20%, hold, +20%, +40%) that reaches **15% quarter-on-quarter revenue growth** while keeping
**12 months of runway**. Forecasts come from Chronos-2 via the Advisor API; costs, burn and runway are calculated
from the forecast.

## Run locally

```bash
npm install
cp .env.example .env.local   # points at the local API on http://127.0.0.1:8787/
npm run dev                  # http://localhost:5173
```

Start the API from the backend repo (local Chronos-2, free, no AWS):

```bash
.venv/bin/python services/advisor_api/dev_server.py
```

## Configuration (`.env.local`, never committed)

| Variable | Meaning |
|---|---|
| `VITE_API_URL` | Advisor API URL (Lambda Function URL in production) |
| `VITE_ACCESS_CODE_REQUIRED` | `false` hides the access code field (local API); default `true` |

## Input files

- **Monthly history (required)**: columns `month, mrr, new_mrr, churned_mrr, marketing, other_opex, cogs, cash`
  (optional `company_id`, `runway`), at least 18 consecutive months.
- **Next 6 months plan (optional)**: columns `month, other_opex` and optionally `cogs_rate`. Without it, other costs
  continue their recent growth and COGS stays at its historical share of MRR.

Uploaded data is sent only to the Advisor API and is not stored.

## API contract

`POST {VITE_API_URL}` with `{"history_csv": "...", "plan_csv": "...", "code": "..."}` returns the report JSON
described in `src/types.ts`. Errors return `{"error": "..."}` with status 400 (bad input), 401 (access code) or 500.
