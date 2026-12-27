'use client';
import { Fragment, useState } from 'react';
import { t } from '@/lib/t';
import { formatLei, formatData, azi, lunaNume, relativ } from '@/lib/format';
import { useCount, iconCat, culoareCat, Suma } from '@/lib/ui';
import { observatii, scor, prognoza } from '@/lib/analiza';
import Casa3D from './Casa3D';
import Foaie from './Foaie';
import { ListaAlerte } from './Stari';
import { CardScor, CardPrognoza } from './Analize';

const PERIOADE = ['luna', 'prev', '30', 'an', 'tot'];
const IMPLICIT = ['rapid', 'strip', 'alerte', 'observatii', 'scor', 'prognoza', 'categorii', 'evolutie', 'heat', 'bugete', 'obiective', 'scadente', 'activitate', 'casa'];
const impl = () => IMPLICIT.map((id) => ({ id, hidden: false }));

function momentZi() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Bucharest' }).format(new Date())) % 24;
  return h >= 5 && h < 11 ? 'salut_dim' : h >= 11 && h < 18 ? 'salut_zi' : h >= 18 && h < 22 ? 'salut_seara' : 'salut_noapte';
}
function interval(p) {
  const hoy = azi();
  const [y, m] = hoy.split('-').map(Number);
  const prima = (yy, mm) => new Date(Date.UTC(yy, mm - 1, 1)).toISOString().slice(0, 10);
  const ultima = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
  if (p === 'prev') return [prima(y, m - 1), ultima(y, m - 1)];
  if (p === '30') { const d = new Date(hoy + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 29); return [d.toISOString().slice(0, 10), hoy]; }
  if (p === 'an') return [`${y}-01-01`, `${y}-12-31`];
  if (p === 'tot') return ['0000-01-01', '9999-12-31'];
  return [prima(y, m), ultima(y, m)];
}
function citesteLay() {
  try {
    const v = JSON.parse(localStorage.getItem('home_layout'));
    if (Array.isArray(v)) {
      const ok = v.filter((x) => IMPLICIT.includes(x.id));
      IMPLICIT.forEach((id) => { if (!ok.some((x) => x.id === id)) ok.push({ id, hidden: false }); });
      return ok;
    }
  } catch (e) { /* ordinea implicită */ }
  return impl();
}

export default function Acasa({ expenses, expenseRaw, incomes, bills, members, cats, budgets, utilities, readings, goals = [], recurring = [], user, alerte, deschide, faGata, toateAlertele, slot }) {
  const [perioada, setPerioada] = useState(() => { try { const p = localStorage.getItem('perioada'); return PERIOADE.includes(p) ? p : 'luna'; } catch (e) { return 'luna'; } });
  const [lay, setLay] = useState(() => (typeof window === 'undefined' ? impl() : citesteLay()));
  const [fo, setFo] = useState(null);
  const [catSel, setCatSel] = useState(null);
  const [intors, setIntors] = useState(false);
  const alegeP = (p) => { setPerioada(p); try { localStorage.setItem('perioada', p); } catch (e) { /* ignorat */ } };
  const salveazaLay = (n) => { setLay(n); try { localStorage.setItem('home_layout', JSON.stringify(n)); } catch (e) { /* ignorat */ } };
  const muta = (i, d) => { const n = [...lay]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; salveazaLay(n); };
  const comuta = (i) => salveazaLay(lay.map((x, k) => (k === i ? { ...x, hidden: !x.hidden } : x)));

  const nume = (members.find((m) => m.user_id === user.id)?.name || '').split(' ')[0];
  const azi_ = azi();
  const acum = azi_.slice(0, 7);
  const [y, m] = acum.split('-').map(Number);
  const nZile = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const ziNr = Number(azi_.slice(8, 10));
  const cheia = (i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7);
  const luna = (e) => e.expense_date.slice(0, 7);
  const sumaLuna = (k) => expenses.filter((e) => luna(e) === k).reduce((s, e) => s + Number(e.amount), 0);
  const serie = [5, 4, 3, 2, 1, 0].map((i) => ({ k: cheia(i), v: sumaLuna(cheia(i)) }));
  const curent = serie[5].v, trecut = serie[4].v;
  const dif = trecut > 0 ? Math.round(((curent - trecut) / trecut) * 100) : null;
  const max = Math.max(...serie.map((x) => x.v), 1);

  // perioada aleasă (implicit luna curentă): cardul principal și categoriile
  const [de, pana] = interval(perioada);
  const inP = (d) => d >= de && d <= pana;
  const exP = expenses.filter((e) => inP(e.expense_date));
  const incP = incomes.filter((x) => inP(x.income_date));
  const cheltP = exP.reduce((s, e) => s + Number(e.amount), 0);
  const venP = incP.reduce((s, x) => s + Number(x.amount), 0);
  const ramas = venP - cheltP;
  const folosit = venP > 0 ? Math.round((cheltP / venP) * 100) : null;
  const estimare = (curent / Math.max(ziNr, 1)) * nZile;
  const afis = useCount(venP > 0 ? ramas : cheltP);
  const prevK = cheia(1);
  const etichetaP = perioada === 'luna' ? lunaNume(acum) : perioada === 'prev' ? lunaNume(prevK) : perioada === '30' ? t('home.et_30') : perioada === 'an' ? String(y) : t('home.et_tot');

  // Azi / Săptămâna / Luna: toate tranzacțiile (inclusiv facturile și abonamentele, la ziua în care au fost adăugate)
  const dow = (new Date(azi_ + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const luni = new Date(Date.UTC(+azi_.slice(0, 4), +azi_.slice(5, 7) - 1, +azi_.slice(8, 10) - dow)).toISOString().slice(0, 10);
  const ziE = (e) => e.created_day || e.expense_date;
  const sAzi = expenses.filter((e) => ziE(e) === azi_).reduce((s, e) => s + Number(e.amount), 0);
  const sSapt = expenses.filter((e) => ziE(e) >= luni && ziE(e) <= azi_).reduce((s, e) => s + Number(e.amount), 0);

  const pe = {};
  exP.forEach((e) => {
    const n = e.label || cats.find((c) => c.id === e.category_id)?.name || t('exp.fara_cat');
    pe[n] = (pe[n] || 0) + Number(e.amount);
  });
  const top = Object.entries(pe).sort((x, z) => z[1] - x[1]).slice(0, 6);
  const C = 2 * Math.PI * 40;
  let off = 0;

  const deplata = bills.filter((b) => !b.paid);
  const urm = deplata.slice(0, 4);
  const valori = readings.filter((r) => r.period.slice(0, 7) === acum).map((r) => {
    const u = utilities.find((x) => x.id === r.utility_id);
    return u ? { nume: u.name, kind: u.kind, valoare: Number(r.amount) } : null;
  }).filter(Boolean);

  const cheltCat = {};
  expenseRaw.filter((e) => e.category_id && luna(e) === acum).forEach((e) => { cheltCat[e.category_id] = (cheltCat[e.category_id] || 0) + Number(e.amount); });
  const bugAll = budgets.map((b) => ({ nume: cats.find((c) => c.id === b.category_id)?.name, limita: Number(b.monthly_limit), chelt: cheltCat[b.category_id] || 0 }))
    .filter((x) => x.nume && x.limita > 0).sort((a, b) => b.chelt / b.limita - a.chelt / a.limita);
  const totLim = bugAll.reduce((s, x) => s + x.limita, 0);
  const totBug = bugAll.reduce((s, x) => s + x.chelt, 0);
  const peZi = Math.max(totLim - totBug, 0) / Math.max(nZile - ziNr + 1, 1);
  const obs = observatii({ expenses: expenseRaw, cats, incomes });
  const venLuna = incomes.filter((x) => x.income_date.slice(0, 7) === acum).reduce((s, x) => s + Number(x.amount), 0);
  const sc = scor({ ven: venLuna, curent, bills, budgets, cheltCat, goals });
  const prog = venLuna > 0 ? prognoza({ ven: venLuna, curent, ziNr, nZile, acum, bills, recurring }) : null;

  const perZi = {};
  expenses.filter((e) => luna(e) === acum).forEach((e) => { perZi[e.expense_date] = (perZi[e.expense_date] || 0) + Number(e.amount); });
  const maxZi = Math.max(...Object.values(perZi), 1);
  const offsL = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  let cum = 0;
  const puncte = Array.from({ length: ziNr }, (_, i) => { cum += perZi[`${acum}-${String(i + 1).padStart(2, '0')}`] || 0; return cum; });
  const spark = perioada === 'luna' && puncte.length > 1 && cum > 0 ? puncte.map((v, i) => `${(i / (puncte.length - 1)) * 100},${100 - (v / cum) * 90}`).join(' ') : null;

  const recente = [...expenseRaw.map((e) => ({ ...e, venit: false })), ...incomes.map((x) => ({ ...x, venit: true }))]
    .filter((x) => x.created_at).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);
  const numeM = (uid) => members.find((m) => m.user_id === uid)?.name || '—';
  const ini = (uid) => numeM(uid).split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();

  const S = {
    rapid: slot,
    strip: (
      <div className="strip">
        <div><small>{t('home.azi')}</small><b><Suma v={sAzi} /></b></div>
        <div><small>{t('home.saptamana')}</small><b><Suma v={sSapt} /></b></div>
        <div><small>{t('home.luna_s')}</small><b><Suma v={curent} /></b></div>
      </div>),
    alerte: alerte.length > 0 ? (<>
      <h2>{t('home.alerte')}{toateAlertele > alerte.length ? ` (${toateAlertele})` : ''}</h2>
      <ListaAlerte lista={alerte} deschide={deschide} faGata={faGata} />
    </>) : null,
    observatii: obs.length > 0 ? (<>
      <h2>{t('home.observatii')}</h2>
      <ul className="card">{obs.map((o, i) => (
        <li key={i} className="obs"><span className="cico sm">{o.ic}</span><span>{o.text}</span></li>))}</ul>
    </>) : null,
    scor: (<><h2>{t('home.scor')}</h2><CardScor s={sc} /></>),
    prognoza: prog ? (<><h2>{t('home.prognoza')}</h2><CardPrognoza prog={prog} /></>) : null,
    categorii: (<>
      <h2>{t('home.pe_categorii')}</h2>
      {top.length && cheltP > 0 ? (
        <div className="card cat2">
          <svg viewBox="0 0 100 100" className="donut" role="img" aria-label={t('home.pe_categorii')}>
            <circle cx="50" cy="50" r="40" fill="none" stroke="var(--line)" strokeWidth="12" />
            {top.map(([n, v]) => {
              const len = (C * v) / cheltP;
              const el = <circle key={n} cx="50" cy="50" r="40" fill="none" stroke={culoareCat(n)} strokeWidth="12" strokeDasharray={`${Math.max(len - 1, 0)} ${C - Math.max(len - 1, 0)}`} strokeDashoffset={-off} transform="rotate(-90 50 50)" />;
              off += len;
              return el;
            })}
            <text x="50" y="49" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--ink)">{Math.round(cheltP).toLocaleString('ro-RO')}</text>
            <text x="50" y="60" textAnchor="middle" fontSize="6.5" fill="var(--mut)">lei</text>
          </svg>
          <ul className="legend-l">{top.map(([n, v]) => (
            <li key={n}>
              <button className="rand" onClick={() => { setCatSel(n); setFo('cat'); }} aria-label={`${n}: ${t('home.vezi_tranz')}`}>
                <span className="row"><span className="cico sm" style={{ background: culoareCat(n) + '2E' }}>{iconCat(n)}</span><span className="nm">{n}</span></span>
                <span className="sum">{formatLei(v)}<small>{Math.round((v / cheltP) * 100)}%</small></span>
              </button>
            </li>))}</ul>
        </div>
      ) : <p className="muted">{t('home.fara_date')}</p>}
    </>),
    evolutie: (<>
      <div className="bar-top"><h2>{t('home.ultimele6')}</h2>
        {dif !== null && <span className={`chip ${dif > 0 ? 'up' : 'down'}`}>{dif > 0 ? '+' : ''}{dif}% {t('home.fata_de')}</span>}</div>
      <div className="card chart">
        {serie.map((x, i) => (
          <div key={x.k} className="bar">
            <small className="bv">{i === 5 && x.v > 0 ? Math.round(x.v).toLocaleString('ro-RO') : ''}</small>
            <i className={i === 5 ? '' : 'dim'} style={{ height: `${Math.max((x.v / max) * 100, 4)}%` }} />
            <span>{lunaNume(x.k, 'short')}</span>
          </div>))}
      </div>
    </>),
    heat: (<>
      <h2>{t('home.zile')}</h2>
      <div className="card heat">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((z, i) => <span key={'h' + i} className="h">{z}</span>)}
        {Array.from({ length: offsL }, (_, i) => <span key={'g' + i} />)}
        {Array.from({ length: nZile }, (_, i) => {
          const dd = `${acum}-${String(i + 1).padStart(2, '0')}`;
          const v = perZi[dd] || 0;
          return <span key={dd} className={`hc${dd === azi_ ? ' azi' : ''}${i + 1 > ziNr ? ' viit' : ''}`} style={v > 0 ? { background: `color-mix(in srgb,var(--a1) ${Math.round(24 + (v / maxZi) * 68)}%,var(--surf2))` } : undefined}>{i + 1}</span>;
        })}
      </div>
    </>),
    bugete: bugAll.length > 0 ? (<>
      <h2>{t('home.bugete')}</h2>
      <div className="card pad-card">
        <p className="buget-zi">{t('home.buget_zi', { suma: formatLei(Math.max(totLim - totBug, 0)), zi: formatLei(peZi) })}</p>
        <ul>{bugAll.slice(0, 4).map((x) => {
          const r = x.chelt / x.limita;
          return (
            <li key={x.nume} className="col">
              <span className="rowb"><span className="row"><span className="cico sm" style={{ background: culoareCat(x.nume) + '2E' }}>{iconCat(x.nume)}</span><span className="nm">{x.nume}</span></span>
                <span className="sum"><small>{formatLei(x.chelt)} / {formatLei(x.limita)}</small></span></span>
              <span className={`prog ${r >= 1 ? 'bad' : r >= 0.8 ? 'warn' : ''}`}><i style={{ width: `${Math.min(r * 100, 100)}%` }} /></span>
            </li>);
        })}</ul>
      </div>
    </>) : null,
    obiective: goals.length > 0 ? (<>
      <h2>{t('home.obiective')}</h2>
      <ul className="card">{goals.slice(0, 3).map((g) => {
        const pr = Math.min(Number(g.saved) / Number(g.target), 1);
        return (
          <li key={g.id} className="col">
            <span className="rowb"><span className="row"><span className="cico sm">{g.emoji}</span><span className="nm">{g.name}</span></span><span className="sum"><small>{Math.round(pr * 100)}%</small></span></span>
            <span className="prog"><i style={{ width: `${pr * 100}%` }} /></span>
          </li>);
      })}</ul>
    </>) : null,
    scadente: (<>
      <h2>{t('home.urmatoarele')}</h2>
      {urm.length ? (
        <ul className="card">{urm.map((b) => (
          <li key={b.id}>
            <span className="row"><span className={`datec ${b.due_date < azi_ ? 'late' : ''}`}><b>{b.due_date.slice(8, 10)}</b>{lunaNume(b.due_date.slice(0, 7), 'short')}</span><span className="nm">{b.title}</span></span>
            <span className="sum">{b.amount != null ? formatLei(b.amount) : ''}</span>
          </li>))}</ul>
      ) : <p className="muted">{t('home.nicio')}</p>}
    </>),
    activitate: recente.length ? (<>
      <h2>{t('home.sec_activitate')}</h2>
      <ul className="card">{recente.map((x) => (
        <li key={x.id}>
          <span className="row"><span className="cico sm av">{ini(x.created_by)}</span>
            <span className="info"><b>{x.description}</b><small>{numeM(x.created_by)} · {relativ(x.created_at)}</small></span></span>
          <span className={`sum ${x.venit ? 'pos' : ''}`}>{x.venit ? '+' : '−'}{formatLei(x.amount)}</span>
        </li>))}</ul>
    </>) : null,
    casa: <Casa3D valori={valori} />,
  };

  return (
    <>
      {nume && <p className="salut">{t('home.' + momentZi(), { nume })}</p>}
      <div className="home-ctl">
        <button className="pill" onClick={() => setFo('per')} aria-label={t('home.perioada')}><span>{t('home.per_' + perioada)}</span><span>▾</span></button>
        <button className="ib" onClick={() => setFo('lay')} aria-label={t('home.personalizeaza')}>⚙</button>
      </div>

      <div className={`flip${intors ? ' on' : ''}`} onClick={() => setIntors(!intors)} role="button" aria-pressed={intors} aria-label={t('home.intoarce')}>
      <section className="hero flip-f">
        <i className="flip-i" aria-hidden="true">↻</i>
        {spark && <svg className="spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={`0,100 ${spark} 100,100`} fill="rgba(255,255,255,.3)" /><polyline points={spark} fill="none" stroke="#fff" strokeWidth="1.6" vectorEffect="non-scaling-stroke" /></svg>}
        <p>{venP > 0 ? t('home.rest') : t('home.cheltuit_p')} · {etichetaP}</p>
        <strong className={venP > 0 && ramas < 0 ? 'minus' : ''}>{formatLei(afis)}</strong>
        {folosit !== null
          ? <><span className="meter"><i style={{ width: `${Math.min(folosit, 100)}%` }} /></span><small className="hero-n">{t('home.folosit', { p: folosit })}</small></>
          : <small className="hero-n">{t('home.fara_venit')}</small>}
        <div className="hero-cols">
          <div><small>{t('home.venituri_s')}</small><b><Suma v={venP} /></b></div>
          <div><small>{t('home.cheltuieli_s')}</small><b><Suma v={cheltP} /></b></div>
          {perioada === 'luna'
            ? <div><small>{t('home.estimare')}</small><b>{formatLei(estimare)}</b></div>
            : <div><small>{t('home.nr_tranz')}</small><b>{exP.length + incP.length}</b></div>}
        </div>
      </section>
      <section className="hero flip-b" aria-hidden={!intors}>
        <div className="carte-sus"><i className="chip-aur" /><span>{t('app.nume')}</span></div>
        <p>{t('home.top_cat')}</p>
        {top.length ? (
          <ul className="top3">{top.slice(0, 3).map(([n, v]) => (
            <li key={n}><span>{iconCat(n)} {n}</span><b>{formatLei(v)}</b><i style={{ width: `${(v / Math.max(cheltP, 1)) * 100}%` }} /></li>))}</ul>
        ) : <p className="hero-n">{t('home.fara_date')}</p>}
        <div className="carte-jos"><small>{t('home.scor_s')}</small><b>{sc.total}<small>/100</small></b></div>
      </section>
      </div>

      {lay.map((x) => (x.hidden ? null : <Fragment key={x.id}>{S[x.id]}</Fragment>))}

      <Foaie deschis={fo === 'cat'} titlu={catSel ? `${iconCat(catSel)} ${catSel}` : ''} inchide={() => setFo(null)}>
        {(() => {
          const lista = catSel ? exP.filter((e) => (e.label || cats.find((c) => c.id === e.category_id)?.name || t('exp.fara_cat')) === catSel).sort((p, q) => q.expense_date.localeCompare(p.expense_date)) : [];
          return (
            <>
              <p className="muted">{t('home.prev_sumar', { n: lista.length, suma: formatLei(lista.reduce((s, e) => s + Number(e.amount), 0)), per: etichetaP })}</p>
              <ul className="card">{lista.map((e) => (
                <li key={e.id}>
                  <span className="info"><b>{e.description || t('home.factura_luna', { luna: lunaNume(e.expense_date.slice(0, 7)) })}</b><small>{formatData(e.expense_date)}</small></span>
                  <span className="sum">−{formatLei(e.amount)}</span>
                </li>))}</ul>
            </>);
        })()}
      </Foaie>
      <Foaie deschis={fo === 'per'} titlu={t('home.perioada')} inchide={() => setFo(null)}>
        <ul className="card">{PERIOADE.map((p) => (
          <li key={p}><button className="rand" onClick={() => { alegeP(p); setFo(null); }}>
            <span className="info"><b>{t('home.per_' + p)}</b></span>{perioada === p && <span className="pos">✓</span>}</button></li>))}</ul>
      </Foaie>
      <Foaie deschis={fo === 'lay'} titlu={t('home.personalizeaza')} inchide={() => setFo(null)}>
        <p className="muted">{t('home.pers_ajutor')}</p>
        <ul className="card lay">{lay.map((x, i) => (
          <li key={x.id} style={x.hidden ? { opacity: 0.55 } : null}>
            <span className="nm">{t('home.sec_' + x.id)}</span>
            <span className="lay-b">
              <button className="ghost mini" disabled={i === 0} onClick={() => muta(i, -1)} aria-label="↑">↑</button>
              <button className="ghost mini" disabled={i === lay.length - 1} onClick={() => muta(i, 1)} aria-label="↓">↓</button>
              <button className={x.hidden ? 'mini' : 'ghost mini'} onClick={() => comuta(i)} aria-label={x.hidden ? t('home.arata') : t('home.ascunde')}>{x.hidden ? '🙈' : '👁'}</button>
            </span>
          </li>))}</ul>
        <button className="ghost" onClick={() => salveazaLay(impl())}>{t('home.reseteaza')}</button>
      </Foaie>
    </>
  );
}
