import { azi, zile, zileTxt, ziBuc, formatLei } from '@/lib/format';
import { t } from '@/lib/t';

const suma = (a, f = (x) => x.amount) => a.reduce((s, x) => s + Number(f(x)), 0);
const lunaDe = (k, d) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1 + d, 1)).toISOString().slice(0, 7);
const nZileLuna = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate();

// Rezumatul unei luni, pentru „Povestea lunii”
export function rezumat({ expenses, incomes, cats, luna }) {
  const ex = expenses.filter((e) => e.expense_date.slice(0, 7) === luna);
  const cheltuit = suma(ex);
  const venit = suma(incomes.filter((x) => x.income_date.slice(0, 7) === luna));
  const prev = suma(expenses.filter((e) => e.expense_date.slice(0, 7) === lunaDe(luna, -1)));
  const pe = {};
  ex.forEach((e) => { const n = e.label || cats.find((c) => c.id === e.category_id)?.name || 'Fără categorie'; pe[n] = (pe[n] || 0) + Number(e.amount); });
  const top = Object.entries(pe).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const perZi = {};
  ex.forEach((e) => { perZi[e.expense_date] = (perZi[e.expense_date] || 0) + Number(e.amount); });
  const zi = Object.entries(perZi).sort((a, b) => b[1] - a[1])[0];
  const azi_ = azi();
  const ziNr = luna === azi_.slice(0, 7) ? Number(azi_.slice(8, 10)) : nZileLuna(luna);
  return {
    cheltuit, venit, prev, top, ziNr,
    rata: venit > 0 ? (venit - cheltuit) / venit : null,
    vs: prev > 0 ? Math.round((cheltuit / prev - 1) * 100) : null,
    scumpa: zi ? { data: zi[0], suma: zi[1] } : null,
    fara: Math.max(ziNr - Object.keys(perZi).length, 0),
    medie: cheltuit / Math.max(ziNr, 1),
  };
}

// Scor financiar 0–100: economisire, bugete, scadențe, obiective (maximum 25 de puncte fiecare)
export function scor({ ven, curent, bills, budgets, cheltCat, goals }) {
  const eco = ven > 0 ? Math.max(0, Math.min((ven - curent) / ven / 0.2, 1)) * 25 : 12;
  const bug = budgets.length ? (budgets.filter((b) => (cheltCat[b.category_id] || 0) <= Number(b.monthly_limit)).length / budgets.length) * 25 : 15;
  const restante = bills.filter((b) => !b.paid && zile(b.due_date) < 0).length;
  const sca = Math.max(25 - restante * 9, 0);
  const ob = goals.length ? Math.min(goals.reduce((s, g) => s + Math.min(Number(g.saved) / Number(g.target), 1), 0) / goals.length, 1) * 25 : 10;
  const parti = { eco, bug, sca, ob };
  const slab = Object.entries(parti).sort((a, b) => a[1] - b[1])[0][0];
  return { total: Math.round(eco + bug + sca + ob), slab, parti: Object.fromEntries(Object.entries(parti).map(([k, v]) => [k, Math.round(v)])) };
}

// Prognoza soldului până la finalul lunii: ritmul tău de cheltuieli + scadențe rămase + tranzacții recurente
export function prognoza({ ven, curent, ziNr, nZile, acum, bills, recurring }) {
  const medie = curent / Math.max(ziNr, 1);
  const ev = {};
  const add = (z, v) => { ev[z] = (ev[z] || 0) + v; };
  bills.filter((b) => !b.paid && b.amount != null && b.due_date.slice(0, 7) === acum).forEach((b) => { const z = Number(b.due_date.slice(8, 10)); if (z > ziNr) add(z, -Number(b.amount)); });
  recurring.filter((r) => r.active && r.day_of_month > ziNr && (!r.last_run || r.last_run < acum + '-01')).forEach((r) => add(r.day_of_month, r.kind === 'income' ? Number(r.amount) : -Number(r.amount)));
  const puncte = [];
  let v = ven - curent;
  for (let z = ziNr; z <= nZile; z++) { if (z > ziNr) v = v - medie + (ev[z] || 0); puncte.push({ zi: z, v }); }
  return { puncte, minim: puncte.reduce((a, p) => (p.v < a.v ? p : a), puncte[0]), final: puncte[puncte.length - 1].v };
}

// Sărbători legale din România (inclusiv Paștele ortodox, calculat)
export function sarbatori(an) {
  const a = an % 4, b = an % 7, c = an % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const paste = new Date(Date.UTC(an, Math.floor((d + e + 114) / 31) - 1, ((d + e + 114) % 31) + 1 + 13));
  const plus = (n) => new Date(paste.getTime() + n * 864e5).toISOString().slice(0, 10);
  const m = {};
  const pune = (data, nume) => { m[data] = m[data] ? `${m[data]} · ${nume}` : nume; };
  [['01-01', 'Anul Nou'], ['01-02', 'A doua zi de Anul Nou'], ['01-06', 'Boboteaza'], ['01-07', 'Sf. Ioan Botezătorul'], ['01-24', 'Ziua Unirii Principatelor'],
    ['05-01', 'Ziua Muncii'], ['06-01', 'Ziua Copilului'], ['08-15', 'Adormirea Maicii Domnului'], ['11-30', 'Sf. Andrei'],
    ['12-01', 'Ziua Națională a României'], ['12-25', 'Crăciunul'], ['12-26', 'A doua zi de Crăciun']].forEach(([md, n]) => pune(`${an}-${md}`, n));
  pune(plus(-2), 'Vinerea Mare'); pune(plus(0), 'Paștele ortodox'); pune(plus(1), 'A doua zi de Paște');
  pune(plus(49), 'Rusaliile'); pune(plus(50), 'A doua zi de Rusalii');
  return m;
}

// Realizări (insigne): se deblochează singure, din datele tale
export function realizari({ expenses, incomes, bills, budgets, goals, utilities, members }) {
  const nTr = expenses.length + incomes.length;
  const zileC = [...new Set(expenses.map((e) => e.expense_date))].sort();
  let max = 0, cur = 0, prev = null;
  for (const d of zileC) {
    const ms = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
    cur = prev !== null && ms - prev === 864e5 ? cur + 1 : 1; prev = ms; max = Math.max(max, cur);
  }
  const acum = azi().slice(0, 7), prevK = lunaDe(acum, -1);
  const econom = [...new Set(incomes.map((i) => i.income_date.slice(0, 7)))].filter((k) => k < acum).some((k) => {
    const v = suma(incomes.filter((i) => i.income_date.slice(0, 7) === k)), c = suma(expenses.filter((e) => e.expense_date.slice(0, 7) === k));
    return v > 0 && (v - c) / v >= 0.2;
  });
  const chelt = {};
  expenses.filter((e) => e.category_id && e.expense_date.slice(0, 7) === prevK).forEach((e) => { chelt[e.category_id] = (chelt[e.category_id] || 0) + Number(e.amount); });
  const bugOk = budgets.length > 0 && expenses.some((e) => e.expense_date.slice(0, 7) === prevK) && budgets.every((b) => (chelt[b.category_id] || 0) <= Number(b.monthly_limit));
  const config = ['electricitate', 'apa', 'gaze'].filter((k) => utilities.some((u) => u.kind === k && Number(u.unit_price) > 0)).length;
  const platite = bills.filter((b) => b.paid).length;
  const restante = bills.filter((b) => !b.paid && zile(b.due_date) < 0).length;
  const strans = goals.reduce((s, g) => s + Number(g.saved), 0);
  return [
    { id: 'start', ic: '🚀', atins: nTr >= 1 },
    { id: 'zece', ic: '📒', atins: nTr >= 10, progres: [Math.min(nTr, 10), 10] },
    { id: 'suta', ic: '💯', atins: nTr >= 100, progres: [Math.min(nTr, 100), 100] },
    { id: 'serie', ic: '🔥', atins: max >= 7, progres: [Math.min(max, 7), 7] },
    { id: 'econom', ic: '🌱', atins: econom },
    { id: 'bugete', ic: '🎯', atins: bugOk },
    { id: 'obiectiv', ic: '🏁', atins: goals.some((g) => Number(g.saved) >= Number(g.target)) },
    { id: 'utilitati', ic: '⚡', atins: config === 3, progres: [config, 3] },
    { id: 'gospodar', ic: '👨‍👩‍👧', atins: members.length >= 2, progres: [Math.min(members.length, 2), 2] },
    { id: 'la_zi', ic: '✅', atins: platite >= 5 && restante === 0, progres: [Math.min(platite, 5), 5] },
    { id: 'strangator', ic: '🐷', atins: strans >= 1000, progres: [Math.round(Math.min(strans, 1000)), 1000] },
  ];
}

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
