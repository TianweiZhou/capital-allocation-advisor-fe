export const money = (x: number) =>
  (x < 0 ? '−$' : '$') + Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: 0 })

export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`

export const months = (x: number | null) => (x === null ? 'Not burning cash' : `${x.toFixed(1)} months`)

export const signedMoney = (x: number) => (x >= 0 ? '+' : '') + money(x)

export const shortMoney = (v: number) => (Math.abs(v) >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1e3)}k`)

export const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`
}
