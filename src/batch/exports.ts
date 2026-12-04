import type { BatchResult } from './types'

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const r = (x: number | null | undefined, d = 2) => (x === null || x === undefined ? '' : x.toFixed(d))

/** One row per company, Excel-friendly (BOM, plain headers). */
export function downloadCsv(res: BatchResult) {
  const hasKey = res.companies.some((c) => c.answer_key)
  const head = ['company_id', 'recommended_move', 'confidence', 'expected_score', 'growth_incl_delayed_effect_pct',
    'lowest_runway_next_quarter_months', 'marketing_next_quarter', 'marketing_next_quarter_if_hold',
    'mrr_month6_likely', 'mrr_month6_low', 'mrr_month6_high', 'expected_score_if_hold',
    ...(hasKey ? ['answer_key_best_move', 'regret'] : [])]
  const rows = res.companies.map((c) => {
    const m = c.moves[c.recommendation.move]
    const hold = c.moves.hold
    const sum3 = (v: number[]) => v.slice(0, 3).reduce((a, b) => a + b, 0)
    return [c.company_id, c.recommendation.label.replace('−', '-'), c.recommendation.confidence,
      r(m.expected_score), r(m.growth * 100), r(m.runway_months, 1), r(sum3(m.marketing), 0), r(sum3(hold.marketing), 0),
      r(m.mrr.mid[5], 0), r(m.mrr.low[5], 0), r(m.mrr.high[5], 0), r(hold.expected_score),
      ...(hasKey ? [c.answer_key?.best_move ?? '', r(c.answer_key?.regret, 3)] : [])]
  })
  const text = [head, ...rows].map((row) => row.join(',')).join('\r\n')
  download('marketing-recommendations.csv', '﻿' + text, 'text/csv;charset=utf-8')
}

/** The full result, to reload later without running the model (backup for live demos). */
export function downloadJson(res: BatchResult) {
  download('advisor-results.json', JSON.stringify(res), 'application/json')
}

export async function readSaved(file: File): Promise<BatchResult> {
  let data: unknown
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('That file is not a saved results file (it is not valid JSON).')
  }
  const d = data as Partial<BatchResult>
  if (d?.mode !== 'batch' || !Array.isArray(d.companies) || !d.summary) {
    throw new Error('That file is not a saved results file from this app.')
  }
  return d as BatchResult
}
