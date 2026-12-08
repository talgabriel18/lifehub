import { t } from '@/lib/t';
import { azi, formatLei, zileTxt } from '@/lib/format';

// Observații simple, calculate din datele tale (fără AI): ce s-a schimbat față de luna trecută.
export function observatii({ expenses, cats, incomes }) {
  const out = [];
  const acum = azi().slice(0, 7);
  const [y, m] = acum.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const nume = (e) => cats.find((c) => c.id === e.category_id)?.name || t('exp.fara_cat');
  const cur = {}, pr = {};
  expenses.forEach((e) => {
    const k = e.expense_date.slice(0, 7), n = nume(e);
    if (k === acum) cur[n] = (cur[n] || 0) + Number(e.amount);
    else if (k === prev) pr[n] = (pr[n] || 0) + Number(e.amount);
  });
  const luna = expenses.filter((e) => e.expense_date.slice(0, 7) === acum);
  const total = luna.reduce((s, e) => s + Number(e.amount), 0);

  const top = Object.entries(cur).sort((a, b) => b[1] - a[1])[0];
  if (top) out.push({ ic: '🏆', text: t('obs.top', { cat: top[0], suma: formatLei(top[1]) }) });
  const zn = Number(azi().slice(8, 10));
  const pana = expenses.filter((e) => e.expense_date.slice(0, 7) === prev && Number(e.expense_date.slice(8, 10)) <= zn).reduce((s, e) => s + Number(e.amount), 0);
  if (zn >= 5 && pana > 0) {
    const pct = Math.round((total / pana - 1) * 100);
    if (Math.abs(pct) >= 10) out.push({ ic: pct < 0 ? '⏱️' : '🔥', text: t(pct < 0 ? 'obs.ritm_mic' : 'obs.ritm_mare', { p: Math.abs(pct) }) });
  }

  let creste = null, scade = null;
  for (const [n, v] of Object.entries(cur)) {
    const p = pr[n] || 0;
    if (p > 0 && v > p * 1.25 && v - p >= 50 && (!creste || v - p > creste.d)) creste = { n, d: v - p, p: Math.round((v / p - 1) * 100) };
  }
  for (const [n, p] of Object.entries(pr)) {
    const v = cur[n] || 0;
    if (v < p * 0.75 && p - v >= 50 && (!scade || p - v > scade.d)) scade = { n, d: p - v, p: Math.round((1 - v / p) * 100) };
  }
  if (creste) out.push({ ic: '📈', text: t('obs.creste', { cat: creste.n, p: creste.p }) });
  if (scade) out.push({ ic: '📉', text: t('obs.scade', { cat: scade.n, p: scade.p }) });

  const mare = [...luna].sort((a, b) => b.amount - a.amount)[0];
  if (mare && luna.length > 2) out.push({ ic: '💸', text: t('obs.mare', { desc: mare.description, suma: formatLei(mare.amount) }) });

  const ziNr = Number(azi().slice(8, 10));
  const fara = ziNr - new Set(luna.map((e) => e.expense_date)).size;
  if (ziNr >= 5 && fara >= 2) out.push({ ic: '🌿', text: t('obs.fara_zile', { n: zileTxt(fara) }) });

  const ven = incomes.filter((x) => x.income_date.slice(0, 7) === acum).reduce((s, x) => s + Number(x.amount), 0);
  if (ven > 0 && total > 0 && (ven - total) / ven >= 0.2) out.push({ ic: '💚', text: t('obs.economii', { p: Math.round(((ven - total) / ven) * 100) }) });
  return out.slice(0, 4);
}
