const L = 'ro-RO', TZ = 'Europe/Bucharest';
export const formatLei = (n) => new Intl.NumberFormat(L, { style: 'currency', currency: 'RON' }).format(Number(n) || 0);
export const formatData = (d) => new Intl.DateTimeFormat(L, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ }).format(new Date(d));
export const formatOra = (d) => new Intl.DateTimeFormat(L, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).format(new Date(d));
export const azi = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ }); // AAAA-LL-ZZ
export function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, 28))).toISOString().slice(0, 10);
}
