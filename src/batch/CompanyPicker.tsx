import type { BatchCompany } from './types'

/** Company selector with previous / next buttons. */
export default function CompanyPicker({ companies, index, onChange }:
  { companies: BatchCompany[]; index: number; onChange: (i: number) => void }) {
  const n = companies.length
  return (
    <div className="picker">
      <button type="button" className="secondary" onClick={() => onChange((index - 1 + n) % n)} aria-label="Previous company">‹</button>
      <select value={index} onChange={(e) => onChange(Number(e.target.value))} aria-label="Company">
        {companies.map((c, i) => (
          <option key={c.company_id} value={i}>Company {c.company_id} · {c.recommendation.label}</option>
        ))}
      </select>
      <button type="button" className="secondary" onClick={() => onChange((index + 1) % n)} aria-label="Next company">›</button>
    </div>
  )
}
