'use client';
import { useState } from 'react';
import { t } from '@/lib/t';
import { formatLei, azi, lunaNume } from '@/lib/format';
import { rezumat, scor } from '@/lib/analiza';
import Poveste from './Poveste';

export function CardScor({ s }) {
  const C = 2 * Math.PI * 40;
  const nivel = s.total >= 80 ? 'exc' : s.total >= 60 ? 'bine' : s.total >= 40 ? 'mediu' : 'atentie';
  const culoare = { exc: 'var(--pos)', bine: 'var(--a1)', mediu: 'var(--warn)', atentie: 'var(--neg)' }[nivel];
  return (
    <div className="card scor">
      <svg viewBox="0 0 100 100" className="ring" role="img" aria-label={t('scor.titlu')}>
        <circle cx="50" cy="50" r="40" fill="none" stroke="var(--line)" strokeWidth="9" />
        <circle cx="50" cy="50" r="40" fill="none" stroke={culoare} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(C * s.total) / 100} ${C}`} transform="rotate(-90 50 50)" />
        <text x="50" y="55" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--ink)">{s.total}</text>
      </svg>
      <div className="scor-t">
        <b>{t('scor.' + nivel)}</b>
        <small>{t('scor.sfat_' + s.slab)}</small>
        <div className="scor-p">{['eco', 'bug', 'sca', 'ob'].map((k) => (
          <span key={k}><small>{t('scor.p_' + k)}</small><i className="prog"><i style={{ width: `${(s.parti[k] / 25) * 100}%`, background: s.parti[k] < 10 ? 'var(--warn)' : undefined }} /></i></span>))}</div>
      </div>
    </div>
  );
}

export function CardPrognoza({ prog }) {
  const v = prog.puncte.map((p) => p.v);
  const mn = Math.min(0, ...v), mx = Math.max(1, ...v);
  const y = (x) => 46 - ((x - mn) / (mx - mn)) * 42;
  const pct = prog.puncte.map((p, i) => `${(i / Math.max(prog.puncte.length - 1, 1)) * 100},${y(p.v)}`).join(' ');
  return (
    <div className="card prog-c">
      <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="prog-svg" aria-hidden="true">
        {mn < 0 && <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="var(--neg)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        <polygon points={`0,50 ${pct} 100,50`} fill="var(--a1)" opacity=".16" />
        <polyline points={pct} fill="none" stroke="var(--a1)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
      </svg>
      <b>{t('prog.final', { suma: formatLei(prog.final) })}</b>
      <small className={prog.minim.v < 0 ? 'late' : ''}>{prog.minim.v < 0 ? t('prog.sub_zero', { zi: prog.minim.zi, suma: formatLei(prog.minim.v) }) : t('prog.ajutor')}</small>
    </div>
  );
}

// „Ce-ar fi dacă?” — cât economisești dacă reduci o categorie, calculat din ultimele 3 luni
export function Simulator({ expenses, cats, goals }) {
  const acum = azi().slice(0, 7);
  const luni = [1, 2, 3].map((i) => new Date(Date.UTC(+acum.slice(0, 4), +acum.slice(5, 7) - 1 - i, 1)).toISOString().slice(0, 7));
  const pe = {};
  expenses.filter((e) => e.category_id && luni.includes(e.expense_date.slice(0, 7))).forEach((e) => { pe[e.category_id] = (pe[e.category_id] || 0) + Number(e.amount); });
  const opt = cats.filter((c) => c.kind === 'expense' && pe[c.id] > 0);
  const [cid, setCid] = useState('');
  const [p, setP] = useState(20);
  if (!opt.length) return <p className="muted">{t('sim.fara_date')}</p>;
  const sel = opt.find((c) => c.id === cid) || opt[0];
  const luna = ((pe[sel.id] / 3) * p) / 100;
  const tinta = goals.find((g) => Number(g.saved) < Number(g.target));
  const luniPanaLa = tinta && luna > 0 ? Math.ceil((Number(tinta.target) - Number(tinta.saved)) / luna) : null;
  return (
    <div className="sim">
      <p className="muted">{t('sim.ajutor')}</p>
      <label>{t('exp.categorie')}<select value={sel.id} onChange={(e) => setCid(e.target.value)}>{opt.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>{t('sim.procent', { p })}<input type="range" min="5" max="60" step="5" value={p} onChange={(e) => setP(Number(e.target.value))} /></label>
      <b>{t('sim.rezultat', { luna: formatLei(luna), an: formatLei(luna * 12) })}</b>
      {luniPanaLa ? <small>{t('sim.obiectiv', { nume: tinta.name, n: luniPanaLa })}</small> : null}
    </div>
  );
}

// „Luna pe scurt”: rezumat în câteva ecrane, care se schimbă singure
export function Pescurt({ expenses, incomes, cats, bills, budgets, goals }) {
  const [deschis, setDeschis] = useState(false);
  const hoy = azi();
  const acum = hoy.slice(0, 7);
  const [y, m] = acum.split('-').map(Number);
  const prevK = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const luna = Number(hoy.slice(8, 10)) < 8 && rezumat({ expenses, incomes, cats, luna: prevK }).cheltuit > 0 ? prevK : acum;
  const rz = rezumat({ expenses, incomes, cats, luna });
  if (!(rz.cheltuit > 0)) return null;
  const cheltCat = {};
  expenses.filter((e) => e.category_id && e.expense_date.slice(0, 7) === acum).forEach((e) => { cheltCat[e.category_id] = (cheltCat[e.category_id] || 0) + Number(e.amount); });
  const curent = expenses.filter((e) => e.expense_date.slice(0, 7) === acum).reduce((s, e) => s + Number(e.amount), 0);
  const ven = incomes.filter((x) => x.income_date.slice(0, 7) === acum).reduce((s, x) => s + Number(x.amount), 0);
  const sc = scor({ ven, curent, bills, budgets, cheltCat, goals });
  return (
    <>
      <button className="story-card" onClick={() => setDeschis(true)}>
        <span className="cico">🎞️</span>
        <span className="info"><b>{t('story.banner')}</b><small>{t('story.banner_sub', { luna: lunaNume(luna) })}</small></span>
        <span className="chev">›</span>
      </button>
      {deschis && <Poveste r={rz} luna={luna} scor={sc.total} inchide={() => setDeschis(false)} />}
    </>
  );
}
