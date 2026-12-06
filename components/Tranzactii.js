'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, formatData, azi } from '@/lib/format';

const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export default function Tranzactii({ kind, hh, user, members, cats, items, reload, setErr }) {
  const venit = kind === 'venituri';
  const tabel = venit ? 'incomes' : 'expenses';
  const dcol = venit ? 'income_date' : 'expense_date';
  const lista = cats.filter((c) => c.kind === (venit ? 'income' : 'expense'));
  const gol = { id: null, description: '', amount: '', category_id: '', date: azi(), paid_by: user.id, split: false };
  const [f, setF] = useState(gol);
  const [luna, setLuna] = useState(azi().slice(0, 7));
  const [q, setQ] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const cat = (id) => cats.find((c) => c.id === id)?.name || t('exp.fara_cat');
  const vizibile = items.filter((x) => x[dcol].slice(0, 7) === luna && x.description.toLowerCase().includes(q.toLowerCase()));
  const total = vizibile.reduce((s, x) => s + Number(x.amount), 0);

  async function salveaza(e) {
    e.preventDefault();
    const row = { description: f.description, amount: num(f.amount), category_id: f.category_id || null, [dcol]: f.date };
    if (!venit) row.paid_by = f.paid_by;
    let id = f.id, error;
    if (f.id) ({ error } = await supabase.from(tabel).update(row).eq('id', f.id));
    else {
      const r = await supabase.from(tabel).insert({ ...row, household_id: hh, created_by: user.id }).select('id').single();
      error = r.error; id = r.data?.id;
    }
    if (error) return setErr(errMsg(error));
    if (!venit && id) {
      if (f.split) { const r = await supabase.rpc('split_expense_equally', { p_expense_id: id }); if (r.error) setErr(errMsg(r.error)); }
      else if (f.id) {
        await supabase.from('expense_shares').delete().eq('expense_id', id);
        await supabase.from('expenses').update({ is_split: false }).eq('id', id);
      }
    }
    setF({ ...gol, category_id: f.category_id, paid_by: f.paid_by }); reload();
  }
  function editeaza(x) {
    setF({ id: x.id, description: x.description, amount: String(x.amount), category_id: x.category_id || '', date: x[dcol], paid_by: x.paid_by || user.id, split: !!x.is_split });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function sterge(id) { await supabase.from(tabel).delete().eq('id', id); if (f.id === id) setF(gol); reload(); }

  return (
    <>
      <form onSubmit={salveaza}>
        <label>{t('exp.descriere')}<input required value={f.description} onChange={set('description')} /></label>
        <label>{t('exp.suma')}<input required inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
        <label>{t('exp.categorie')}
          <select value={f.category_id} onChange={set('category_id')}>
            <option value="">{t('exp.fara_cat')}</option>
            {lista.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        <label>{t('exp.data')}<input type="date" value={f.date} onChange={set('date')} /></label>
        {!venit && members.length > 1 && <>
          <label>{t('exp.platit_de')}
            <select value={f.paid_by} onChange={set('paid_by')}>{members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></label>
          <label className="chk"><input type="checkbox" checked={f.split} onChange={set('split')} />{t('exp.imparte')}</label></>}
        <button>{f.id ? t('tr.salveaza') : venit ? t('tr.adauga_venit') : t('tr.adauga_chelt')}</button>
        {f.id && <button type="button" className="ghost" onClick={() => setF(gol)}>{t('common.anuleaza')}</button>}
      </form>

      <div className="filtre">
        <input type="month" value={luna} onChange={(e) => setLuna(e.target.value)} aria-label={t('tr.luna')} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('tr.cauta')} />
      </div>
      <p className="tot">{t('tr.total_luna')}: <b className={venit ? 'pos' : ''}>{formatLei(total)}</b></p>
      {vizibile.length ? (
        <ul className="card">{vizibile.map((x) => (
          <li key={x.id}>
            <span>{x.description}<br /><small>{cat(x.category_id)} · {formatData(x[dcol])}{x.is_split ? ` · ${t('exp.impartit')}` : ''}</small></span>
            <span className="sum">{venit ? '+' : ''}{formatLei(x.amount)}<br />
              <button className="ghost mini" onClick={() => editeaza(x)}>{t('common.modifica')}</button>{' '}
              <button className="ghost mini" onClick={() => sterge(x.id)}>{t('common.sterge')}</button></span>
          </li>))}</ul>
      ) : <p className="muted">{t('common.gol')}</p>}
    </>
  );
}
