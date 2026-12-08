import { azi, zile } from '@/lib/format';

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
