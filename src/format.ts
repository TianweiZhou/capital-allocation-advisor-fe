export const money = (x: number) =>
  (x < 0 ? '−$' : '$') + Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: 0 })

export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`

export const months = (x: number | null) => (x === null ? 'Not burning cash' : `${x.toFixed(1)} months`)

export const signedMoney = (x: number) => (x >= 0 ? '+' : '') + money(x)
