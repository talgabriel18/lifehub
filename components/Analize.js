'use client';
import { useState, useEffect } from 'react';
import { t } from '@/lib/t';
import { formatLei, azi, lunaNume, formatData } from '@/lib/format';
import { rezumat, scor } from '@/lib/analiza';
import { createPortal } from 'react-dom';
import { iconCat, useCount } from '@/lib/ui';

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

const FUNDAL = [
  'linear-gradient(160deg,#1E3A8A,#7C3AED)', 'linear-gradient(160deg,#0E2547,#18A9E0)', 'linear-gradient(160deg,#0B3B3A,#34E0B5)',
  'linear-gradient(160deg,#4C1D95,#EC4899)', 'linear-gradient(160deg,#134E4A,#F5C86B)', 'linear-gradient(160deg,#0B1F3A,#34E0B5)',
];
const Numar = ({ v }) => <strong className="story-n">{formatLei(useCount(v))}</strong>;

// „Povestea lunii”: rezumat în câteva ecrane, care se schimbă singure (ca Stories)
export function Poveste({ r, luna, scor, inchide, inceput = 0 }) {
  const nume = lunaNume(luna);
  const [i, setI] = useState(inceput);
  const sl = [];
  sl.push(<><span className="story-ic">✨</span><h2>{t('story.intro', { luna: nume })}</h2><p>{t('story.intro_sub')}</p></>);
  sl.push(<><p>{t('story.cheltuit')}</p><Numar v={r.cheltuit} />{r.vs !== null && <p>{r.vs <= 0 ? t('story.mai_putin', { p: Math.abs(r.vs) }) : t('story.mai_mult', { p: r.vs })}</p>}</>);
  if (r.top.length) {
    const [n, v] = r.top[0];
    sl.push(<><p>{t('story.top')}</p><span className="story-ic">{iconCat(n)}</span><h2>{n}</h2><strong className="story-n sm">{formatLei(v)}</strong>
      <p>{t('story.din_total', { p: Math.round((v / Math.max(r.cheltuit, 1)) * 100) })}</p>
      {r.top.slice(1).map(([n2, v2]) => <p key={n2} className="story-li">{iconCat(n2)} {n2} · {formatLei(v2)}</p>)}</>);
  }
  if (r.scumpa) sl.push(<><p>{t('story.zi_scumpa')}</p><span className="story-ic">📅</span><h2>{formatData(r.scumpa.data)}</h2><strong className="story-n sm">{formatLei(r.scumpa.suma)}</strong>{r.fara > 0 && <p>{t('story.fara_zile', { n: r.fara === 1 ? 'o zi' : `${r.fara} zile` })}</p>}</>);
  sl.push(r.rata !== null
    ? <><span className="story-ic">{r.rata >= 0.2 ? '🌱' : r.rata >= 0 ? '⚖️' : '⚠️'}</span><h2>{t('story.rata', { p: Math.round(r.rata * 100) })}</h2></>
    : <><p>{t('story.medie')}</p><strong className="story-n">{formatLei(r.medie)}</strong></>);
  sl.push(<><p>{t('story.scor')}</p><strong className="story-n big">{scor}<small>/100</small></strong>
    <button className="story-b" onClick={distribuie}>{t('story.distribuie')}</button></>);
  const n = sl.length;

  async function distribuie() {
    const text = t('story.share', { luna: nume, suma: formatLei(r.cheltuit), scor });
    try { if (navigator.share) await navigator.share({ title: 'LifeHub365', text }); else await navigator.clipboard.writeText(text); } catch (e) { /* anulat */ }
  }
  useEffect(() => {
    if (i >= n - 1) return undefined;
    const id = setTimeout(() => setI(i + 1), 6000);
    return () => clearTimeout(id);
  }, [i, n]);

  return createPortal(
    <div className="story" style={{ background: FUNDAL[i % FUNDAL.length] }}>
      <div className="story-bars">{sl.map((_, k) => <i key={k} className={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
      <button className="story-x" onClick={inchide} aria-label={t('story.inchide')}>✕</button>
      <div className="story-c" key={i}>{sl[i]}</div>
      <button className="story-z st" aria-label="‹" onClick={() => setI(Math.max(i - 1, 0))} />
      <button className="story-z dr" aria-label="›" onClick={() => (i >= n - 1 ? inchide() : setI(i + 1))} />
    </div>,
    document.body
  );
}
