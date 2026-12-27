const L = 'ro-RO', TZ = 'Europe/Bucharest';
export const formatLei = (n) => `${new Intl.NumberFormat(L, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0)} lei`;
export const formatData = (d) => new Intl.DateTimeFormat(L, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ }).format(new Date(d));
export const formatOra = (d) => new Intl.DateTimeFormat(L, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).format(new Date(d));
export const azi = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ }); // AAAA-LL-ZZ
export function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, 28))).toISOString().slice(0, 10);
}
export const lunaNume = (k, lung = 'long') =>
  new Intl.DateTimeFormat(L, { month: lung, timeZone: 'UTC' }).format(new Date(k + '-01T00:00:00Z')).replace('.', '');
export const ziBuc = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ });
export const zileTxt = (n) => (n === 1 ? 'o zi' : `${n} zile`);
export function zile(d) {
  const a = azi();
  return Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5);
}
// Data (AAAA-LL-ZZ) + oră (HH:MM) în fusul Europe/Bucharest -> ISO UTC
export function bucIso(d, h = '00:00') {
  const guess = new Date(`${d}T${h}:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(guess);
  const g = (k) => Number(parts.find((p) => p.type === k).value);
  const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'));
  return new Date(guess.getTime() - (asUtc - guess.getTime())).toISOString();
}
export const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
export const fmtN = (n) => Number(n).toFixed(2).replace('.', ',');
export function descarcaCSV(nume, rows) {
  const csv = '\uFEFF' + rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nume;
  a.click();
}
export function relativ(iso) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'acum';
  if (m < 60) return `acum ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `acum ${h} ${h === 1 ? 'oră' : 'ore'}`;
  const z = Math.round(h / 24);
  return z === 1 ? 'ieri' : z < 7 ? `acum ${z} zile` : formatData(iso.slice(0, 10));
}
