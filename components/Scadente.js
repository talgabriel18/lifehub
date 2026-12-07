'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, formatData, azi, addMonths, zile, zileTxt, num } from '@/lib/format';
import Foaie from './Foaie';
import Gol from './Stari';

const RECUR = { none: 'bills.nu', monthly: 'bills.lunar', quarterly: 'bills.trimestrial', yearly: 'bills.anual' };

export default function Scadente({ hh, user, bills, cats, reload, setErr, start, anunta }) {
  const gol = { id: null, title: '', amount: '', due_date: azi(), recurrence: 'none', category_id: '' };
  const [f, setF] = useState(gol);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [arata, setArata] = useState(!!start);
  useEffect(() => { if (start) setArata(true); }, [start]);
  const inchide = () => { setArata(false); setF(gol); };

  async function salveaza(e) {
    e.preventDefault();
    const row = { title: f.title, amount: f.amount ? num(f.amount) : null, due_date: f.due_date, recurrence: f.recurrence, category_id: f.category_id || null };
    const r = f.id ? await supabase.from('bills').update(row).eq('id', f.id) : await supabase.from('bills').insert({ ...row, household_id: hh, created_by: user.id });
    if (r.error) return setErr(errMsg(r.error));
    inchide(); reload();
    if (anunta) anunta(t('toast.salvat'));
  }
  async function plateste(b) {
    await supabase.from('bills').update({ paid: true, paid_at: new Date().toISOString() }).eq('id', b.id);
    if (b.amount != null) await supabase.from('expenses').insert({ household_id: hh, category_id: b.category_id, description: b.title, amount: b.amount, expense_date: azi(), paid_by: user.id, created_by: user.id });
    if (b.recurrence !== 'none') {
      const n = { monthly: 1, quarterly: 3, yearly: 12 }[b.recurrence];
      await supabase.from('bills').insert({ household_id: hh, title: b.title, amount: b.amount, category_id: b.category_id, due_date: addMonths(b.due_date, n), recurrence: b.recurrence, created_by: user.id });
    }
    reload();
    if (anunta) anunta(t('toast.platit'));
  }
  function editeaza(b) {
    setF({ id: b.id, title: b.title, amount: b.amount != null ? String(b.amount) : '', due_date: b.due_date, recurrence: b.recurrence, category_id: b.category_id || '' });
  }
  async function sterge(id) {
    const x = bills.find((r) => r.id === id);
    await supabase.from('bills').delete().eq('id', id); inchide(); reload();
    if (anunta && x) anunta(t('toast.sters'), async () => { await supabase.from('bills').insert(x); reload(); });
  }
  const ang = angajamente(bills);
  const stare = (b) => { const z = zile(b.due_date); return b.paid ? '' : z < 0 ? t('alerte.restanta', { n: zileTxt(-z) }) : z === 0 ? t('alerte.azi') : ''; };

  return (
    <>
      <div className="bar-top"><h2>{t('sub.scadente')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('tr.editeaza') : t('bills.nou')} inchide={inchide}>
      <form onSubmit={salveaza}>
        <label>{t('bills.titlu')}<input required value={f.title} onChange={set('title')} /></label>
        <label>{t('bills.suma')}<input inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
        <label>{t('bills.scadenta')}<input type="date" required value={f.due_date} onChange={set('due_date')} /></label>
        <label>{t('exp.categorie')}
          <select value={f.category_id} onChange={set('category_id')}>
            <option value="">{t('exp.fara_cat')}</option>
            {cats.filter((c) => c.kind === 'expense').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>{t('bills.recurenta')}
          <select value={f.recurrence} onChange={set('recurrence')}>{Object.entries(RECUR).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></label>
        <small className="muted">{t('bills.ajutor')}</small>
        <button>{f.id ? t('tr.salveaza') : t('common.adauga')}</button>
        {f.id && <button type="button" className="danger" onClick={() => sterge(f.id)}>{t('common.sterge')}</button>}
      </form>
      </Foaie>
      {ang > 0 && <div className="card ang"><small>{t('bills.angajamente')}</small><b>{t('bills.pe_luna_an', { x: formatLei(ang), y: formatLei(ang * 12) })}</b></div>}
      {bills.length ? (
        <ul className="card">{bills.map((b) => (
          <li key={b.id} style={b.paid ? { opacity: 0.5 } : null}>
            <span>{b.title}<br /><small className={!b.paid && zile(b.due_date) < 0 ? 'late' : ''}>{formatData(b.due_date)} · {t(RECUR[b.recurrence])}{stare(b) ? ` · ${stare(b)}` : ''}</small></span>
            <span className="sum">{b.amount != null ? formatLei(b.amount) : ''}<br />
              {b.paid ? <small>{t('bills.platita')}</small> : <button className="mini" onClick={() => plateste(b)}>{t('bills.plateste')}</button>}{' '}
              <button className="ghost mini" onClick={() => editeaza(b)}>{t('common.modifica')}</button>{' '}
              <button className="ghost mini" onClick={() => sterge(b.id)}>{t('common.sterge')}</button></span>
          </li>))}</ul>
      ) : <Gol ic="📅" titlu={t('gol.scadente.t')} text={t('gol.scadente.d')} buton={t('gol.scadente.b')} onClick={() => setArata(true)} />}
    </>
  );
}

// Cât te costă lunar scadențele care se repetă (trimestrial / anual împărțite la lună)
function angajamente(bills) {
  const f = { monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
  return bills.filter((b) => !b.paid && f[b.recurrence] && b.amount != null).reduce((s, b) => s + Number(b.amount) * f[b.recurrence], 0);
}
