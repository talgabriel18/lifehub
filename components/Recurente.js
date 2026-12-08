'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, num } from '@/lib/format';
import { iconCat, culoareCat } from '@/lib/ui';
import Foaie from './Foaie';
import Gol from './Stari';

export default function Recurente({ hh, user, members, cats, recurring, reload, setErr, anunta }) {
  const gol = { id: null, kind: 'expense', description: '', amount: '', category_id: '', day: '1', paid_by: user.id, active: true };
  const [f, setF] = useState(gol);
  const [arata, setArata] = useState(false);
  const inchide = () => { setArata(false); setF(gol); };
  const cat = (id) => cats.find((c) => c.id === id)?.name || t('exp.fara_cat');
  const venit = f.kind === 'income';
  const lunar = (k) => recurring.filter((r) => r.active && r.kind === k).reduce((s, r) => s + Number(r.amount), 0);

  async function salveaza(e) {
    e.preventDefault();
    const row = {
      kind: f.kind, description: f.description.trim(), amount: num(f.amount), category_id: f.category_id || null,
      day_of_month: Math.min(Math.max(Math.round(Number(f.day)) || 1, 1), 28), paid_by: venit ? null : f.paid_by, active: f.active,
    };
    const r = f.id ? await supabase.from('recurring').update(row).eq('id', f.id) : await supabase.from('recurring').insert({ ...row, household_id: hh, created_by: user.id });
    if (r.error) return setErr(errMsg(r.error));
    inchide(); reload(); if (anunta) anunta(t('toast.salvat'));
  }
  async function sterge() {
    const x = recurring.find((r) => r.id === f.id);
    await supabase.from('recurring').delete().eq('id', f.id); inchide(); reload();
    if (anunta && x) anunta(t('toast.sters'), async () => { await supabase.from('recurring').insert(x); reload(); });
  }
  async function comuta(r) { await supabase.from('recurring').update({ active: !r.active }).eq('id', r.id); reload(); }
  const edit = (r) => setF({ id: r.id, kind: r.kind, description: r.description, amount: String(r.amount), category_id: r.category_id || '', day: String(r.day_of_month), paid_by: r.paid_by || user.id, active: r.active });

  return (
    <>
      <div className="bar-top"><h2>{t('rec.titlu')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      <p className="muted">{t('rec.ajutor')}</p>
      {recurring.length > 0 && <div className="card ang"><small>{t('rec.sumar')}</small><b>{t('rec.sumar_val', { v: formatLei(lunar('income')), c: formatLei(lunar('expense')) })}</b></div>}
      {recurring.length ? (
        <ul className="card">{recurring.map((r) => (
          <li key={r.id} className="col rec" style={r.active ? null : { opacity: 0.6 }}>
            <button className="rand" onClick={() => edit(r)}>
              <span className="cico" style={{ background: culoareCat(cat(r.category_id)) + '24' }}>{iconCat(cat(r.category_id))}</span>
              <span className="info"><b>{r.description}</b><small>{t('rec.pe_luna', { zi: r.day_of_month })}</small></span>
              <span className={`sum ${r.kind === 'income' ? 'pos' : ''}`}>{r.kind === 'income' ? '+' : '−'}{formatLei(r.amount)}</span>
            </button>
            <div className="rec-act"><button className="ghost mini" onClick={() => edit(r)}>{t('common.modifica')}</button><button className={r.active ? 'ghost mini' : 'mini'} onClick={() => comuta(r)}>{r.active ? t('rec.activ') : t('rec.oprita')}</button></div>
          </li>))}</ul>
      ) : <Gol ic="🔁" titlu={t('gol.recurente.t')} text={t('gol.recurente.d')} buton={t('gol.recurente.b')} onClick={() => setArata(true)} />}

      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('rec.editeaza') : t('rec.nou')} inchide={inchide}>
        <form onSubmit={salveaza}>
          <div className="seg">{[['expense', 'rec.tip_chelt'], ['income', 'rec.tip_venit']].map(([k, l]) => (
            <button type="button" key={k} className={f.kind === k ? 'on' : ''} onClick={() => setF({ ...f, kind: k, category_id: '' })}>{t(l)}</button>))}</div>
          <label>{t('exp.descriere')}<input required value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
          <label>{t('exp.suma')}<input required inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
          <label>{t('exp.categorie')}
            <select value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}>
              <option value="">{t('exp.fara_cat')}</option>
              {cats.filter((c) => c.kind === (venit ? 'income' : 'expense')).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <label>{t('rec.ziua')}<input type="number" min="1" max="28" required value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} /></label>
          {!venit && members.length > 1 && (
            <label>{t('exp.platit_de')}
              <select value={f.paid_by} onChange={(e) => setF({ ...f, paid_by: e.target.value })}>{members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></label>)}
          <button>{t('tr.salveaza')}</button>
          {f.id && <button type="button" className="danger" onClick={sterge}>{t('common.sterge')}</button>}
        </form>
      </Foaie>
    </>
  );
}
