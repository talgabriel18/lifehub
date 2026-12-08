import { t } from '@/lib/t';
import { azi, zile, zileTxt, ziBuc, formatLei } from '@/lib/format';

export function calculeazaAlerte({ reminders, utilities, bills, documents, events, budgets, cats, expenses, readings = [] }) {
  const out = [];
  const ziua = Number(azi().slice(8, 10));
  const luna1 = azi().slice(0, 8) + '01';

  reminders.filter((r) => r.active && r.day_of_month <= ziua && (!r.last_done || r.last_done < luna1)).forEach((r) => {
    const u = utilities.find((x) => x.id === r.utility_id);
    out.push({ id: 'm' + r.id, ton: 'warn', titlu: r.title || t('memento.tip_' + r.kind),
      text: [u?.name, t('memento.intrebare_' + r.kind)].filter(Boolean).join(' · '), tab: u ? 'utilitati' : null, sel: u?.id, gata: r.id });
  });
  bills.filter((b) => !b.paid).forEach((b) => {
    const z = zile(b.due_date);
    if (z < 0) out.push({ id: 'b' + b.id, ton: 'bad', titlu: b.title, text: t('alerte.restanta', { n: zileTxt(-z) }), tab: 'bani', sub: 'scadente' });
    else if (z <= (b.remind_days ?? 3)) out.push({ id: 'b' + b.id, ton: 'warn', titlu: b.title, text: z === 0 ? t('alerte.azi') : t('alerte.in_zile', { n: zileTxt(z) }), tab: 'bani', sub: 'scadente' });
  });
  documents.filter((d) => d.expires_on).forEach((d) => {
    const z = zile(d.expires_on);
    if (z < 0) out.push({ id: 'd' + d.id, ton: 'bad', titlu: d.title, text: t('alerte.doc_expirat'), tab: 'documente' });
    else if (z <= (d.remind_days ?? 30)) out.push({ id: 'd' + d.id, ton: 'warn', titlu: d.title, text: t('alerte.doc_expira', { n: zileTxt(z) }), tab: 'documente' });
  });
  events.forEach((e) => {
    const z = zile(ziBuc(e.starts_at));
    if (z === 0 || z === 1) out.push({ id: 'e' + e.id, ton: 'info', titlu: e.title, text: z === 0 ? t('alerte.ev_azi') : t('alerte.ev_maine'), tab: 'calendar' });
  });
  const acum = azi().slice(0, 7);
  const chelt = {};
  expenses.filter((e) => e.category_id && e.expense_date.slice(0, 7) === acum).forEach((e) => { chelt[e.category_id] = (chelt[e.category_id] || 0) + Number(e.amount); });
  budgets.forEach((b) => {
    const lim = Number(b.monthly_limit), c = chelt[b.category_id] || 0;
    const nume = cats.find((x) => x.id === b.category_id)?.name;
    if (!nume || lim <= 0) return;
    if (c >= lim) out.push({ id: 'g' + b.id, ton: 'bad', titlu: nume, text: t('alerte.buget_depasit', { suma: formatLei(c), limita: formatLei(lim) }), tab: 'bani', sub: 'bugete' });
    else if (c >= lim * 0.8) out.push({ id: 'g' + b.id, ton: 'warn', titlu: nume, text: t('alerte.buget_aproape', { p: Math.round((c / lim) * 100) }), tab: 'bani', sub: 'bugete' });
  });
  const [ya, ma] = azi().split('-').map(Number);
  const limita = new Date(Date.UTC(ya, ma - 2, 1)).toISOString().slice(0, 10);
  utilities.filter((u) => u.unit).forEach((u) => {
    const [nou, vechi] = readings.filter((r) => r.utility_id === u.id);
    if (!nou || !vechi || nou.period < limita || Number(vechi.unit_price) <= 0 || Number(nou.unit_price) === Number(vechi.unit_price)) return;
    const p = Math.round((Number(nou.unit_price) / Number(vechi.unit_price) - 1) * 100);
    const fmt = (v) => Number(v).toFixed(2).replace('.', ',');
    out.push({ id: 'p' + u.id, ton: 'info', titlu: u.name, text: t('alerte.pret', { a: fmt(vechi.unit_price), b: fmt(nou.unit_price), unit: u.unit, p: (p > 0 ? '+' : '') + p + '%' }).replace('%%', '%'), tab: 'utilitati', sel: u.id });
  });
  const ord = { bad: 0, warn: 1, info: 2 };
  return out.sort((a, b) => ord[a.ton] - ord[b.ton]);
}
