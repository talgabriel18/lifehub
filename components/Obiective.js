'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, formatData, num, zile } from '@/lib/format';
import Foaie from './Foaie';
import Gol, { Confetti } from './Stari';
import { Simulator } from './Analize';

const EMOJI = ['🎯', '🏖️', '🚗', '🏠', '💻', '📱', '🎓', '💍', '🛋️', '🎁', '🩺', '🌍'];

export default function Obiective({ hh, user, goals, expenses = [], cats = [], reload, setErr, anunta }) {
  const gol = { id: null, name: '', emoji: '🎯', target: '', deadline: '' };
  const [f, setF] = useState(gol);
  const [arata, setArata] = useState(false);
  const [contrib, setContrib] = useState(null);
  const [conf, setConf] = useState(false);
  const inchide = () => { setArata(false); setF(gol); };

  async function salveaza(e) {
    e.preventDefault();
    const row = { name: f.name.trim(), emoji: f.emoji, target: num(f.target), deadline: f.deadline || null };
    if (!(row.target > 0)) return setErr(t('ob.eroare_tinta'));
    const r = f.id ? await supabase.from('goals').update(row).eq('id', f.id) : await supabase.from('goals').insert({ ...row, household_id: hh, created_by: user.id });
    if (r.error) return setErr(errMsg(r.error));
    inchide(); reload(); if (anunta) anunta(t('toast.salvat'));
  }
  async function sterge() {
    if (!window.confirm(t('ob.confirma_sterge'))) return;
    await supabase.from('goals').delete().eq('id', f.id);
    inchide(); reload();
  }
  async function muta(semn) {
    const v = num(contrib.suma);
    if (!(v > 0)) return;
    const nou = Math.max(Number(contrib.goal.saved) + semn * v, 0);
    const { error } = await supabase.from('goals').update({ saved: nou }).eq('id', contrib.goal.id);
    if (error) return setErr(errMsg(error));
    const atins = Number(contrib.goal.saved) < Number(contrib.goal.target) && nou >= Number(contrib.goal.target);
    setContrib(null); reload(); if (anunta) anunta(t('toast.salvat'));
    if (atins) { setConf(true); setTimeout(() => setConf(false), 3800); }
  }
  const edit = (g) => setF({ id: g.id, name: g.name, emoji: g.emoji, target: String(g.target), deadline: g.deadline || '' });

  return (
    <>
      <div className="bar-top"><h2>{t('ob.titlu')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      {goals.length ? goals.map((g) => {
        const p = Math.min(Number(g.saved) / Number(g.target), 1);
        const ramas = Math.max(Number(g.target) - Number(g.saved), 0);
        const z = g.deadline ? zile(g.deadline) : null;
        const luni = z != null && z > 0 ? Math.max(Math.ceil(z / 30), 1) : null;
        return (
          <div key={g.id} className="card goal">
            <div className="goal-h">
              <span className="cico">{g.emoji}</span>
              <span className="info"><b>{g.name}</b><small>{t('ob.strans', { a: formatLei(g.saved), b: formatLei(g.target) })}</small></span>
              <span className={`tag ${p >= 1 ? 'ok' : ''}`}>{Math.round(p * 100)}%</span>
            </div>
            <span className="prog"><i style={{ width: `${p * 100}%` }} /></span>
            <small>{ramas <= 0 ? t('ob.atins') : luni ? `${t('ob.mai_ai', { suma: formatLei(ramas) })} · ${t('ob.pe_luna', { suma: formatLei(ramas / luni), data: formatData(g.deadline) })}` : t('ob.mai_ai', { suma: formatLei(ramas) })}</small>
            <div className="goal-act">
              <button className="mini" onClick={() => setContrib({ goal: g, suma: '' })}>{t('ob.adauga_bani')}</button>
              <button className="ghost mini" onClick={() => edit(g)}>{t('common.modifica')}</button>
            </div>
          </div>);
      }) : <Gol ic="🏁" titlu={t('gol.obiective.t')} text={t('gol.obiective.d')} buton={t('gol.obiective.b')} onClick={() => setArata(true)} />}

      <h2>{t('sim.titlu')}</h2>
      <div className="card pad"><Simulator expenses={expenses} cats={cats} goals={goals} /></div>
      {conf && <Confetti />}

      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('ob.editeaza') : t('ob.nou')} inchide={inchide}>
        <form onSubmit={salveaza}>
          <label>{t('ob.nume')}<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>{t('ob.tinta')}<input required inputMode="decimal" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} /></label>
          <label>{t('ob.termen')}<input type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></label>
          <label>{t('ob.emoji')}</label>
          <div className="chips wrap">{EMOJI.map((x) => <button type="button" key={x} className={f.emoji === x ? 'on' : ''} onClick={() => setF({ ...f, emoji: x })}>{x}</button>)}</div>
          <button>{t('ob.salveaza')}</button>
          {f.id && <button type="button" className="danger" onClick={sterge}>{t('common.sterge')}</button>}
        </form>
      </Foaie>
      <Foaie deschis={!!contrib} titlu={contrib ? `${contrib.goal.emoji} ${contrib.goal.name}` : ''} inchide={() => setContrib(null)}>
        {contrib && (
          <form onSubmit={(e) => { e.preventDefault(); muta(1); }}>
            <label>{t('ob.suma')}<input required inputMode="decimal" value={contrib.suma} onChange={(e) => setContrib({ ...contrib, suma: e.target.value })} /></label>
            <button>{t('ob.adauga_bani')}</button>
            <button type="button" className="ghost" onClick={() => muta(-1)}>{t('ob.retrage')}</button>
          </form>)}
      </Foaie>
    </>
  );
}
