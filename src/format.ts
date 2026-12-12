/** Ekranga chiqarish uchun yaxlitlash va formatlash. */

export function formatMoney(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '−' : '';
  const digits = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${digits} so‘m`;
}

export function formatSignedMoney(value: number): string {
  return value < 0 ? formatMoney(value) : `+${formatMoney(value)}`;
}

export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')} mln`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1).replace(/\.0$/, '')} ming`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatNumberInput(value: string): string {
  const normalized = value.replace(/\s/g, '').replace(',', '.');
  if (normalized === '' || normalized === '-' || normalized === '.') return normalized;
  const number = Number(normalized);
  if (!Number.isFinite(number)) return value;
  return String(number);
}
