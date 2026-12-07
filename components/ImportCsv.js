'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, formatData } from '@/lib/format';
import { iconCat, culoareCat } from '@/lib/ui';
import { parseCSV, parseSuma, parseData, detecteaza } from '@/lib/csv';
import { ghiceste } from '@/lib/categorii';

const cheie = (d, desc, suma) => `${d}|${String(desc).toLowerCase()}|${Number(suma).toFixed(2)}`;

export default function ImportCsv({ hh, user, cats, expenses, incomes, reload, setErr, anunta }) {
  const [rows, setRows] = useState(null);
  const [inv, setInv] = useState(false);
  const [ocupat, setOcupat] = useState(false);

  async function citeste(e) {
    const fisier = e.target.files[0];
    if (!fisier) return;
    try { setRows(parseCSV(await fisier.text())); } catch { setErr(t('errors.generica')); }
  }

  const det = rows ? detecteaza(rows) : null;
  const tx = rows ? rows.slice(det.start).map((r) => {
    const d = parseData(r[det.col.date]);
    if (!d) return null;
    let sum = null;
    if (det.col.debit >= 0 || det.col.credit >= 0) {
      const db = parseSuma(r[det.col.debit]), cr = parseSuma(r[det.col.credit]);
      if (db) sum = -Math.abs(db); else if (cr) sum = Math.abs(cr);
    } else sum = parseSuma(r[det.col.amount]);
    if (!sum) return null;
    if (inv) sum = -sum;
    const venit = sum > 0;
    const desc = ((r[det.col.desc] || '').trim() || t('imp.fara_desc')).slice(0, 120);
    const cat = cats.find((c) => c.name === ghiceste(desc, venit) && c.kind === (venit ? 'income' : 'expense'));
    return { date: d, desc, amount: Math.abs(sum), venit, category_id: cat?.id || null };
  }).filter(Boolean) : [];
  const existente = new Set([...expenses.map((x) => cheie(x.expense_date, x.description, x.amount)), ...incomes.map((x) => cheie(x.income_date, x.description, x.amount))]);
  const noi = tx.filter((x) => !existente.has(cheie(x.date, x.desc, x.amount)));

  async function importa() {
    setOcupat(true);
    try {
      const ch = noi.filter((x) => !x.venit).map((x) => ({ household_id: hh, category_id: x.category_id, description: x.desc, amount: x.amount, expense_date: x.date, paid_by: user.id, created_by: user.id }));
      const vn = noi.filter((x) => x.venit).map((x) => ({ household_id: hh, category_id: x.category_id, description: x.desc, amount: x.amount, income_date: x.date, created_by: user.id }));
      for (let i = 0; i < ch.length; i += 200) { const r = await supabase.from('expenses').insert(ch.slice(i, i + 200)); if (r.error) throw r.error; }
      for (let i = 0; i < vn.length; i += 200) { const r = await supabase.from('incomes').insert(vn.slice(i, i + 200)); if (r.error) throw r.error; }
      const n = noi.length;
      setRows(null); reload();
      if (anunta) anunta(t('imp.gata', { n }));
    } catch (er) { setErr(errMsg(er)); }
    setOcupat(false);
  }

  return (
    <>
      <h2 className="pagina-t">{t('imp.titlu')}</h2>
      <p className="muted">{t('imp.ajutor')}</p>
      <label>{t('imp.fisier')}<input type="file" accept=".csv,text/csv,text/plain" onChange={citeste} /></label>
      {rows && (
        <>
          <label className="chk"><input type="checkbox" checked={inv} onChange={(e) => setInv(e.target.checked)} />{t('imp.inverseaza')}</label>
          {tx.length ? (
            <>
              <div className="card ang">
                <small>{t('imp.gasite', { n: tx.length })}</small>
                <b>{t('imp.noi', { n: noi.length })}{tx.length - noi.length > 0 ? ` · ${t('imp.duplicate', { n: tx.length - noi.length })}` : ''}</b>
              </div>
              <h2>{t('imp.previzualizare')}</h2>
              <ul className="card">{noi.slice(0, 6).map((x, i) => {
                const nume = cats.find((c) => c.id === x.category_id)?.name || t('exp.fara_cat');
                return (
                  <li key={i}>
                    <span className="row"><span className="cico sm" style={{ background: culoareCat(nume) + '2E' }}>{iconCat(nume)}</span>
                      <span className="info"><b>{x.desc}</b><small>{nume} · {formatData(x.date)}</small></span></span>
                    <span className={`sum ${x.venit ? 'pos' : ''}`}>{x.venit ? '+' : '−'}{formatLei(x.amount)}</span>
                  </li>);
              })}</ul>
              <button className="wide" disabled={ocupat || !noi.length} onClick={importa}>{t('imp.importa', { n: noi.length })}</button>
            </>
          ) : <p className="err">{t('imp.nimic')}</p>}
        </>)}
    </>
  );
}
