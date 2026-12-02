import type { BatchResult } from './batch/types'
import type { Report } from './types'

const API_URL = import.meta.env.VITE_API_URL as string | undefined
export const ACCESS_CODE_REQUIRED = (import.meta.env.VITE_ACCESS_CODE_REQUIRED ?? 'true') !== 'false'

async function post<T>(payload: Record<string, unknown>): Promise<T> {
  if (!API_URL) throw new Error('The app is not configured: VITE_API_URL is missing.')
  let res: Response
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error("Couldn't reach the forecast service. Check your connection and try again.")
  }
  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new Error(`The forecast service returned an unexpected response (HTTP ${res.status}).`)
  }
  if (!res.ok) {
    const msg = (body as { error?: string })?.error
    throw new Error(msg || `The forecast service returned an error (HTTP ${res.status}).`)
  }
  return body as T
}

export function analyze(historyCsv: string, planCsv: string | null, code: string): Promise<Report> {
  return post<Report>({ history_csv: historyCsv, plan_csv: planCsv ?? undefined, code })
}

/** Many companies in one upload (history and plan files with a company_id column). */
export function analyzeBatch(historyCsv: string, planCsv: string | null, answerKeyCsv: string | null,
  code: string): Promise<BatchResult> {
  return post<BatchResult>({
    mode: 'batch', history_csv: historyCsv, plan_csv: planCsv ?? undefined,
    answer_key_csv: answerKeyCsv ?? undefined, code,
  })
}
