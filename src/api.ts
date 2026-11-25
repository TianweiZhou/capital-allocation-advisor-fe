import type { Report } from './types'

const API_URL = import.meta.env.VITE_API_URL as string | undefined
export const ACCESS_CODE_REQUIRED = (import.meta.env.VITE_ACCESS_CODE_REQUIRED ?? 'true') !== 'false'

export async function analyze(historyCsv: string, planCsv: string | null, code: string): Promise<Report> {
  if (!API_URL) throw new Error('The app is not configured: VITE_API_URL is missing.')
  let res: Response
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ history_csv: historyCsv, plan_csv: planCsv ?? undefined, code }),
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
  return body as Report
}
