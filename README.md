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

## Pages

| URL | For | What it does |
|---|---|---|
| `#/` | one company | Upload one history (and plan) file, get the full scenario report. |
| `#/pitch` | business pitch | Upload a portfolio (many companies in one file): recommendation split, runway alerts, sortable company table, plain-language detail per company, Excel CSV download. |
| `#/academic` | academic presentation | Same upload plus an optional answer key: method, pooled marketing effect, backtest error, right move % and regret, confusion matrix, benchmark tables, company explorer, limitations. |

Both portfolio pages share one upload, so you can switch between them without re-running. **Save results** downloads
the full result as JSON; **or load saved results** reopens it without the API (a backup for live demos).
Benchmark tables on the academic page are fixed numbers from the backend's evaluation scripts (`src/batch/benchmarks.ts`).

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

`POST {VITE_API_URL}` with `{"history_csv": "...", "plan_csv": "...", "code": "..."}` returns the report JSON.
Add `"mode": "batch"` (and optionally `"answer_key_csv"`) for many companies in one upload; files need a `company_id` column
described in `src/types.ts`. Errors return `{"error": "..."}` with status 400 (bad input), 401 (access code) or 500.
