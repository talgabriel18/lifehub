'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi } from '@/lib/format';

const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

function Rand({ c, buget, cheltuit, hh, reload, setErr }) {
  const [nume, setNume] = useState(c.name);
  const [lim, setLim] = useState(buget ? String(buget.monthly_limit) : '');
  const exp = c.kind === 'expense';
  const raport = buget && Number(buget.monthly_limit) > 0 ? cheltuit / Number(buget.monthly_limit) : 0;

  async function redenumeste() {
    if (!nume.trim() || nume.trim() === c.name) return;
    const { error } = await supabase.from('categories').update({ name: nume.trim() }).eq('id', c.id);
    if (error) setErr(errMsg(error)); else reload();
  }
  async function salveazaLimita() {
    const v = num(lim);
    if (v > 0) {
      const { error } = await supabase.from('budgets').upsert({ household_id: hh, category_id: c.id, monthly_limit: v }, { onConflict: 'household_id,category_id' });
      if (error) return setErr(errMsg(error));
    } else if (buget) await supabase.from('budgets').delete().eq('id', buget.id);
    reload();
  }
  async function sterge() {
    if (!window.confirm(t('bug.sterge_conf'))) return;
    await supabase.from('categories').delete().eq('id', c.id); reload();
  }
  return (
    <li className="col">
      <span className="rowb">
        <input className="inline" value={nume} onChange={(e) => setNume(e.target.value)} onBlur={redenumeste} aria-label={t('exp.categorie')} />
        <button className="ghost mini" onClick={sterge}>{t('common.sterge')}</button>
      </span>
      {exp && <>
        <span className="rowb">
          <input className="inline lim" inputMode="decimal" value={lim} onChange={(e) => setLim(e.target.value)} onBlur={salveazaLimita} placeholder={t('bug.limita_ph')} aria-label={t('bug.limita')} />
          <small className="muted">{formatLei(cheltuit)} {t('bug.cheltuit')}</small>
        </span>
        {buget && <span className={`prog ${raport >= 1 ? 'bad' : raport >= 0.8 ? 'warn' : ''}`}><i style={{ width: `${Math.min(raport * 100, 100)}%` }} /></span>}
      </>}
    </li>
  );
}

export default function Bugete({ hh, cats, expenses, budgets, reload, setErr }) {
  const [nume, setNume] = useState('');
  const [kind, setKind] = useState('expense');
  const acum = azi().slice(0, 7);
  const chelt = {};
  expenses.filter((e) => e.category_id && e.expense_date.slice(0, 7) === acum).forEach((e) => { chelt[e.category_id] = (chelt[e.category_id] || 0) + Number(e.amount); });

  async function adauga(e) {
    e.preventDefault();
    const { error } = await supabase.from('categories').insert({ household_id: hh, name: nume.trim(), kind });
    if (error) return setErr(errMsg(error));
    setNume(''); reload();
  }
  const rand = (c) => <Rand key={c.id} c={c} hh={hh} buget={budgets.find((b) => b.category_id === c.id)} cheltuit={chelt[c.id] || 0} reload={reload} setErr={setErr} />;

  return (
    <>
      <h2>{t('bug.titlu')}</h2>
      <p className="muted">{t('bug.ajutor')}</p>
      <ul className="card">{cats.filter((c) => c.kind === 'expense').map(rand)}</ul>
      <h2>{t('bug.categorii_venit')}</h2>
      <ul className="card">{cats.filter((c) => c.kind === 'income').map(rand)}</ul>
      <h2>{t('bug.categorie_noua')}</h2>
      <form onSubmit={adauga}>
        <label>{t('exp.categorie')}<input required value={nume} onChange={(e) => setNume(e.target.value)} /></label>
        <label>{t('util.tip_label')}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="expense">{t('bug.tip_chelt')}</option><option value="income">{t('bug.tip_venit')}</option></select></label>
        <button>{t('common.adauga')}</button>
      </form>
    </>
  );
}
