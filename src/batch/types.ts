// Batch response of the Advisor API ("mode": "batch"); see packages/advisor_core/batch.py in the backend repo.

export type MoveKey = 'minus40' | 'minus20' | 'hold' | 'plus20' | 'plus40'
export const MOVE_KEYS: MoveKey[] = ['minus40', 'minus20', 'hold', 'plus20', 'plus40']
export const MOVE_LABEL: Record<MoveKey, string> = {
  minus40: '−40%', minus20: '−20%', hold: 'Hold', plus20: '+20%', plus40: '+40%',
}
export const MOVE_COLOR: Record<MoveKey, string> = {
  minus40: '#b4462b', minus20: '#e08a3c', hold: '#64748b', plus20: '#3a8f6b', plus40: '#1f6f8b',
}

/** Plain-language action for each move. */
export const ACTION: Record<MoveKey, string> = {
  minus40: 'Cut marketing by 40%', minus20: 'Cut marketing by 20%', hold: 'Keep marketing as planned',
  plus20: 'Raise marketing by 20%', plus40: 'Raise marketing by 40%',
}
export const companyHref = (id: string) => `#/pitch/company/${encodeURIComponent(id)}`

export interface Path3 { low: number[]; mid: number[]; high: number[] }

export interface BatchMove {
  label: string
  marketing: number[]
  expected_score: number
  score_low_mid_high: number[]
  growth: number
  growth_next_quarter_only: number
  runway_months: number | null
  meets_growth: boolean
  meets_runway: boolean
  mrr: Path3
}

export interface AnswerKeyRow {
  best_move: MoveKey
  right: boolean
  regret: number
  regret_lam0: number | null
  regret_lam05: number | null
  breach_share: number | null
  random_regret: number
}

export interface BatchCompany {
  company_id: string
  recommendation: { move: MoveKey; label: string; confidence: 'low' | 'normal' }
  snapshot: {
    last_mrr: number; last_marketing: number; cash: number; last_quarter_revenue: number
    current_runway_months: number | null; churn_rate: number
  }
  history: { months: number[]; mrr: number[] }
  forecast_months: number[]
  moves: Record<MoveKey, BatchMove>
  backtest_miss_pct: number | null
  answer_key?: AnswerKeyRow
}

export interface BatchSummary {
  companies: number
  move_counts: Record<MoveKey, number>
  low_confidence: number
  runway_risk_if_hold: number
  runway_risk_recommended: number
  reach_growth_target_recommended: number
  reach_growth_target_if_hold: number
  median_growth_recommended: number
  median_growth_if_hold: number
  marketing_next_quarter: { if_hold: number; recommended: number }
  revenue_6_months: { if_hold: number; recommended: number }
  avg_expected_score: { if_hold: number; recommended: number }
  median_backtest_miss_pct: number | null
}

export interface BatchEvaluation {
  companies_scored: number
  companies_missing: number
  right_move: number
  avg_regret: number
  avg_regret_lam0: number | null
  avg_regret_lam05: number | null
  random_regret: number
  avg_breach_share: number | null
  near_zero_regret: number
  chosen_counts: Record<MoveKey, number>
  best_counts: Record<MoveKey, number>
  confusion: Record<MoveKey, Record<MoveKey, number>>
}

export interface BatchResult {
  mode: 'batch'
  companies: BatchCompany[]
  errors: Record<string, string>
  summary: BatchSummary
  method: {
    name: string; effect_weights: number[]; reference_companies: number; effect_source: string
    quantiles: number[]; score_weights: number[]; near_tie: number; growth_target: number; min_runway: number
    plan_source: string
  }
  evaluation?: BatchEvaluation
  elapsed_seconds: number
}
