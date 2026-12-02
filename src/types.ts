// Response of the Advisor API (bussiness application repo: packages/advisor_core/advisor.py `analyze`).

export type MoveKey = 'minus40' | 'minus20' | 'hold' | 'plus20' | 'plus40'

export interface NextQuarter {
  growth: number // team definition: next quarter revenue + the move's extra revenue in the quarter after, vs last quarter
  growth_next_quarter_only?: number
  expected_score?: number // team score averaged over low / middle / high forecasts; highest wins
  score_low_mid_high?: number[]
  net_burn: number
  cash_end: number
  runway_months: number | null // lowest runway in the next quarter; null = not burning cash
  meets_growth: boolean
  meets_runway: boolean
}

export interface Scenario {
  move: MoveKey
  label: string
  multiplier: number
  marketing: number
  mrr: { forecast: number[]; likely_low: number[]; likely_high: number[] }
  mrr_answer_key?: number[]
  next_quarter: NextQuarter
}

export interface BacktestSeries {
  key: string
  label: string
  values: number[]
  miss_abs: number
  miss_pct: number
}

export interface Report {
  company_id: string
  months: { history: number[]; forecast: number[] }
  targets: { growth: number; min_runway_months: number }
  recommendation: {
    move: MoveKey
    label: string
    reason: string
    confidence: 'low' | 'normal'
    confidence_note: string
  }
  snapshot: {
    last_mrr: number
    last_marketing: number
    cash: number
    last_quarter_revenue: number
    current_runway_months: number | null
    churn_rate: number
    cogs_rate: number
    plan_source: string
  }
  highlights: {
    growth_min: number
    growth_max: number
    runway_min: number | null
    runway_max: number | null
    marketing_effect_final_month: number
  }
  evidence: {
    marketing_levels: number
    correlations: { lag: number; value: number }[]
    level: 'weak' | 'ok'
    message: string
  }
  history: { months: number[]; mrr: number[] }
  backtest: { months: number[]; actual: number[]; series: BacktestSeries[] }
  scenarios: Scenario[]
  caveats: string[]
  answer_key?: { move: MoveKey; matches: boolean }
}
