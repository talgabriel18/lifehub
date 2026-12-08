'use client';
import { useState } from 'react';
import { t } from '@/lib/t';
import { formatLei, azi, lunaNume } from '@/lib/format';
import { useCount, iconCat, culoareCat } from '@/lib/ui';
import Casa3D from './Casa3D';
import { ListaAlerte } from './Notificari';
import { observatii } from '@/lib/observatii';
import { rezumat, scor, prognoza } from '@/lib/analiza';
import Poveste from './Poveste';
import { CardScor, CardPrognoza } from './Analize';

function momentZi() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Bucharest' }).format(new Date())) % 24;
  return h >= 5 && h < 11 ? 'salut_dim' : h >= 11 && h < 18 ? 'salut_zi' : h >= 18 && h < 22 ? 'salut_seara' : 'salut_noapte';
}

export default function Acasa({ expenses, expenseRaw, incomes, bills, members, cats, budgets, utilities, readings, goals = [], recurring = [], user, alerte, deschide, faGata, toateAlertele, slot }) {
  const nume = (members.find((m) => m.user_id === user.id)?.name || '').split(' ')[0];
  const acum = azi().slice(0, 7);
  const [y, m] = acum.split('-').map(Number);
  const nZile = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const ziNr = Number(azi().slice(8, 10));
  const cheia = (i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7);
  const luna = (e) => e.expense_date.slice(0, 7);
  const serie = [5, 4, 3, 2, 1, 0].map((i) => {
    const k = cheia(i);
    return { k, v: expenses.filter((e) => luna(e) === k).reduce((s, e) => s + Number(e.amount), 0) };
  });
  const curent = serie[5].v, trecut = serie[4].v;
  const dif = trecut > 0 ? Math.round(((curent - trecut) / trecut) * 100) : null;
  const max = Math.max(...serie.map((x) => x.v), 1);
  const ven = incomes.filter((x) => x.income_date.slice(0, 7) === acum).reduce((s, x) => s + Number(x.amount), 0);
  const ramas = ven - curent;
  const estimare = (curent / Math.max(ziNr, 1)) * nZile;
  const folosit = ven > 0 ? Math.round((curent / ven) * 100) : null;
  const afis = useCount(ven > 0 ? ramas : curent);

  const azi_ = azi();
  const dow = (new Date(azi_ + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const luni = new Date(Date.UTC(+azi_.slice(0, 4), +azi_.slice(5, 7) - 1, +azi_.slice(8, 10) - dow)).toISOString().slice(0, 10);
  const sAzi = expenseRaw.filter((e) => e.expense_date === azi_).reduce((s, e) => s + Number(e.amount), 0);
  const sSapt = expenseRaw.filter((e) => e.expense_date >= luni && e.expense_date <= azi_).reduce((s, e) => s + Number(e.amount), 0);

  const pe = {};
  expenses.filter((e) => luna(e) === acum).forEach((e) => {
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
  const sc = scor({ ven, curent, bills, budgets, cheltCat, goals });
  const prog = ven > 0 ? prognoza({ ven, curent, ziNr, nZile, acum, bills, recurring }) : null;
  const prevK = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const lunaP = ziNr < 8 && rezumat({ expenses, incomes, cats, luna: prevK }).cheltuit > 0 ? prevK : acum;
  const rz = rezumat({ expenses, incomes, cats, luna: lunaP });
  const obs = observatii({ expenses: expenseRaw, cats, incomes });
  const [poveste, setPoveste] = useState(false);
  const nepl = bills.filter((b) => !b.paid && b.amount != null && b.due_date.slice(0, 7) === acum).reduce((s, b) => s + Number(b.amount), 0);
  const aziPoti = ven > 0 ? (ven - curent - nepl) / Math.max(nZile - ziNr + 1, 1) : null;

  const perZi = {};
  expenses.filter((e) => luna(e) === acum).forEach((e) => { perZi[e.expense_date] = (perZi[e.expense_date] || 0) + Number(e.amount); });
  const maxZi = Math.max(...Object.values(perZi), 1);
  const offsL = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  let cum = 0;
  const puncte = Array.from({ length: ziNr }, (_, i) => { cum += perZi[`${acum}-${String(i + 1).padStart(2, '0')}`] || 0; return cum; });
  const spark = puncte.length > 1 && cum > 0 ? puncte.map((v, i) => `${(i / (puncte.length - 1)) * 100},${100 - (v / cum) * 90}`).join(' ') : null;

  return (
    <>
      {nume && <p className="salut">{t('home.' + momentZi(), { nume })}</p>}
      <section className="hero">
        {spark && <svg className="spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={`0,100 ${spark} 100,100`} fill="rgba(255,255,255,.3)" /><polyline points={spark} fill="none" stroke="#fff" strokeWidth="1.6" vectorEffect="non-scaling-stroke" /></svg>}
        <p>{ven > 0 ? t('home.ramas') : t('home.luna')} · {lunaNume(acum)}</p>
        <strong className={ven > 0 && ramas < 0 ? 'minus' : ''}>{formatLei(afis)}</strong>
        {folosit !== null
          ? <><span className="meter"><i style={{ width: `${Math.min(folosit, 100)}%` }} /></span><small className="hero-n">{t('home.folosit', { p: folosit })}</small></>
          : <small className="hero-n">{t('home.fara_venit')}</small>}
        {aziPoti !== null && <span className="chip azi-chip">{aziPoti > 0 ? t('home.azi_poti', { suma: formatLei(aziPoti) }) : t('home.depasit')}</span>}
        <div className="hero-cols">
          <div><small>{t('home.venituri_s')}</small><b>{formatLei(ven)}</b></div>
          <div><small>{t('home.cheltuieli_s')}</small><b>{formatLei(curent)}</b></div>
          <div><small>{t('home.estimare')}</small><b>{formatLei(estimare)}</b></div>
        </div>
      </section>

      {slot}

      <div className="strip">
        <div><small>{t('home.azi')}</small><b>{formatLei(sAzi)}</b></div>
        <div><small>{t('home.saptamana')}</small><b>{formatLei(sSapt)}</b></div>
        <div><small>{t('home.luna_s')}</small><b>{formatLei(curent)}</b></div>
      </div>

      {rz.cheltuit > 0 && (
        <button className="story-card" onClick={() => setPoveste(true)}>
          <span className="cico">✨</span>
          <span className="info"><b>{t('story.banner', { luna: lunaNume(lunaP) })}</b><small>{t('story.banner_sub')}</small></span>
          <span className="chev">›</span>
        </button>)}
      {poveste && <Poveste r={rz} luna={lunaP} scor={sc.total} inchide={() => setPoveste(false)} />}

      {alerte.length > 0 && (<>
        <h2>{t('home.alerte')}{toateAlertele > alerte.length ? ` (${toateAlertele})` : ''}</h2>
        <ListaAlerte lista={alerte} deschide={deschide} faGata={faGata} />
      </>)}

      {obs.length > 0 && (<>
        <h2>{t('home.observatii')}</h2>
        <ul className="card">{obs.map((o, i) => (
          <li key={i} className="obs"><span className="cico sm">{o.ic}</span><span>{o.text}</span></li>))}</ul>
      </>)}

      <h2>{t('home.scor')}</h2>
      <CardScor s={sc} />
      {prog && (<><h2>{t('home.prognoza')}</h2><CardPrognoza prog={prog} /></>)}

      <h2>{t('home.pe_categorii')}</h2>
      {top.length && curent > 0 ? (
        <div className="card cat2">
          <svg viewBox="0 0 100 100" className="donut" role="img" aria-label={t('home.pe_categorii')}>
            <circle cx="50" cy="50" r="40" fill="none" stroke="var(--line)" strokeWidth="12" />
            {top.map(([n, v]) => {
              const len = (C * v) / curent;
              const el = <circle key={n} cx="50" cy="50" r="40" fill="none" stroke={culoareCat(n)} strokeWidth="12" strokeDasharray={`${Math.max(len - 1, 0)} ${C - Math.max(len - 1, 0)}`} strokeDashoffset={-off} transform="rotate(-90 50 50)" />;
              off += len;
              return el;
            })}
            <text x="50" y="49" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--ink)">{Math.round(curent).toLocaleString('ro-RO')}</text>
            <text x="50" y="60" textAnchor="middle" fontSize="6.5" fill="var(--mut)">lei</text>
          </svg>
          <ul className="legend-l">{top.map(([n, v]) => (
            <li key={n}>
              <span className="row"><span className="cico sm" style={{ background: culoareCat(n) + '2E' }}>{iconCat(n)}</span><span className="nm">{n}</span></span>
              <span className="sum">{formatLei(v)}<small>{Math.round((v / curent) * 100)}%</small></span>
            </li>))}</ul>
        </div>
      ) : <p className="muted">{t('home.fara_date')}</p>}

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

      {bugAll.length > 0 && (<>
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
      </>)}

      {goals.length > 0 && (<>
        <h2>{t('home.obiective')}</h2>
        <ul className="card">{goals.slice(0, 3).map((g) => {
          const pr = Math.min(Number(g.saved) / Number(g.target), 1);
          return (
            <li key={g.id} className="col">
              <span className="rowb"><span className="row"><span className="cico sm">{g.emoji}</span><span className="nm">{g.name}</span></span><span className="sum"><small>{Math.round(pr * 100)}%</small></span></span>
              <span className="prog"><i style={{ width: `${pr * 100}%` }} /></span>
            </li>);
        })}</ul>
      </>)}

      <h2>{t('home.urmatoarele')}</h2>
      {urm.length ? (
        <ul className="card">{urm.map((b) => (
          <li key={b.id}>
            <span className="row"><span className={`datec ${b.due_date < azi() ? 'late' : ''}`}><b>{b.due_date.slice(8, 10)}</b>{lunaNume(b.due_date.slice(0, 7), 'short')}</span><span className="nm">{b.title}</span></span>
            <span className="sum">{b.amount != null ? formatLei(b.amount) : ''}</span>
          </li>))}</ul>
      ) : <p className="muted">{t('home.nicio')}</p>}

      <Casa3D valori={valori} />
    </>
  );
}
