// Fixed results from the backend's evaluation scripts on the team's 200-company test set (no company data).
// services/advisor_batch/evaluate.py (30 Nov) and effect_models.py (1 Dec). Every row decides with the team score.

export interface BenchRow { name: string; right: number; regret: number; ours?: boolean; note?: string }

export const BENCHMARKS: BenchRow[] = [
  { name: 'Hybrid: Chronos-2 + pooled regression, expected score over the likely range', right: 0.75, regret: 0.18, ours: true },
  { name: 'Older hybrid (0–1 month marketing effect), middle forecast', right: 0.68, regret: 0.60 },
  { name: 'Pooled regression only (no Chronos-2), middle forecast', right: 0.66, regret: 0.63 },
  { name: 'Hybrid, middle forecast only (no likely range)', right: 0.66, regret: 0.69 },
  { name: 'Chronos-2 with cross-learning (companies in one group)', right: 0.49, regret: 1.23 },
  { name: 'Chronos-2 + marketing 2–3 months earlier', right: 0.39, regret: 1.29 },
  { name: 'Chronos-2 alone, marketing as a covariate', right: 0.33, regret: 1.57 },
  { name: 'Always −40%', right: 0.19, regret: 2.20 },
  { name: 'Random move', right: 0.20, regret: 5.84 },
  { name: 'Always +40%', right: 0.29, regret: 12.88 },
]

export const EFFECT_MODELS: BenchRow[] = [
  { name: 'Pooled, one shared timing (used)', right: 0.75, regret: 0.18, ours: true },
  { name: 'Pooled, longer carryover (0–6 months)', right: 0.74, regret: 0.21 },
  { name: 'Partial pooling: own timing per company, pulled to the group', right: 0.72, regret: 0.23 },
  { name: 'Diminishing returns (log spend)', right: 0.68, regret: 0.23 },
  { name: 'Per-company delay probabilities', right: 0.61, regret: 0.49 },
  { name: 'Diagnostic: true per-company delay given', right: 0.74, regret: 0.18, note: 'not usable in practice' },
]

export const TEST_SET = { right: 0.75, regret: 0.18, random: 5.84, companies: 200 }
