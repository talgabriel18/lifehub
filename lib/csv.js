// Citire de extrase bancare în format CSV (separator ; , sau tab; sume cu virgulă sau punct; date ZZ.LL.AAAA sau AAAA-LL-ZZ).
export function parseCSV(text) {
  const t = text.replace(/^\uFEFF/, '');
  const prima = t.split(/\r?\n/)[0] || '';
  const delim = [';', '\t', ','].map((d) => [d, prima.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], cell = '', q = false;
  const inchide = () => { row.push(cell); cell = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; inchide(); }
    else cell += c;
  }
  if (cell !== '' || row.length) inchide();
  return rows;
}

export function parseSuma(v) {
  let s = String(v ?? '').trim();
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || s.startsWith('-') || s.startsWith('−') || s.endsWith('-');
  s = s.replace(/[^\d.,]/g, '');
  if (!s) return null;
  const pc = s.lastIndexOf('.'), vc = s.lastIndexOf(',');
  if (pc >= 0 && vc >= 0) s = pc > vc ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  else if (vc >= 0) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  else if (pc >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) && n !== 0 ? (neg ? -n : n) : null;
}

export function parseData(v) {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

export function detecteaza(rows) {
  const idx = rows.findIndex((r) => r.length > 2 && r.some((c) => /\b(data|date)\b/i.test(c)));
  if (idx < 0) {
    const n = rows[0]?.length || 0;
    return { start: 0, col: { date: 0, desc: Math.min(1, n - 1), amount: n - 1, debit: -1, credit: -1 } };
  }
  const h = rows[idx].map((c) => c.toLowerCase());
  const gaseste = (rx) => h.findIndex((c) => rx.test(c));
  const col = {
    date: gaseste(/(data|date)/),
    desc: gaseste(/(descriere|detalii|description|beneficiar|merchant|payee|referin|nume)/),
    amount: gaseste(/^(suma|sum|amount|valoare)/),
    debit: gaseste(/(debit|retragere|plati|plăți|withdraw)/),
    credit: gaseste(/(credit|depunere|incas|încas|deposit)/),
  };
  if (col.desc < 0) col.desc = h.findIndex((c, i) => i !== col.date && i !== col.amount && i !== col.debit && i !== col.credit);
  return { start: idx + 1, col };
}
