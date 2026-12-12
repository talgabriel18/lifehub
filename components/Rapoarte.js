'use client';
import { useState } from 'react';
import { t } from '@/lib/t';
import { formatLei, formatData, azi } from '@/lib/format';
import { Pescurt } from './Analize';

const cheie = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
const luna = (k, lung) => new Intl.DateTimeFormat('ro-RO', { month: lung, timeZone: 'UTC' }).format(new Date(k + '-01T00:00:00Z')).replace('.', '');
const fmt = (n) => Number(n).toFixed(2).replace('.', ',');

export default function Rapoarte({ expenses, incomes, readings, utilities, cats, bills = [], budgets = [], goals = [] }) {
  const [mod, setMod] = useState('luna');
  const [off, setOff] = useState(0);
  const acum = azi();
  const y = Number(acum.slice(0, 4)), m = Number(acum.slice(5, 7));
  const count = mod === 'luna' ? 1 : mod === 'semestru' ? 6 : 12;
  const baza = mod === 'luna' ? y * 12 + (m - 1) : mod === 'semestru' ? y * 12 + (m <= 6 ? 0 : 6) : y * 12;
  const start = baza + off * count;
  const chei = Array.from({ length: count }, (_, i) => cheie(start + i));
  const prec = Array.from({ length: count }, (_, i) => cheie(start - count + i));
  const ex = (ks) => expenses.filter((e) => ks.includes(e.expense_date.slice(0, 7)));
  const rd = (ks) => readings.filter((r) => !(r.note || '').startsWith('exp:') && ks.includes(r.period.slice(0, 7)));
  const sum = (a) => a.reduce((s, x) => s + Number(x.amount), 0);
  const totEx = sum(ex(chei)), totUt = sum(rd(chei)), tot = totEx + totUt;
  const venChei = incomes.filter((x) => chei.includes(x.income_date.slice(0, 7)));
  const totVen = venChei.reduce((s, x) => s + Number(x.amount), 0);
  const totPrec = sum(ex(prec)) + sum(rd(prec));
  const dif = totPrec > 0 ? Math.round(((tot - totPrec) / totPrec) * 100) : null;
  const an = chei[0].slice(0, 4);
  const titlu = mod === 'luna' ? `${luna(chei[0], 'long')} ${an}`
    : mod === 'semestru' ? t('rap.semestrul', { nr: chei[0].slice(5) === '01' ? 'I' : 'II', an }) : t('rap.anul', { an });

  const pc = {};
  ex(chei).forEach((e) => { const n = cats.find((c) => c.id === e.category_id)?.name || t('exp.fara_cat'); pc[n] = (pc[n] || 0) + Number(e.amount); });
  const cat = Object.entries(pc).sort((a, b) => b[1] - a[1]);
  const pu = {};
  rd(chei).forEach((r) => {
    const u = utilities.find((x) => x.id === r.utility_id);
    if (!u) return;
    const o = pu[u.id] || (pu[u.id] = { nume: u.name, unit: u.unit, suma: 0, consum: 0 });
    o.suma += Number(r.amount); o.consum += Number(r.consumption || 0);
  });
  const uti = Object.values(pu).sort((a, b) => b.suma - a.suma);
  const maxB = Math.max(...cat.map((x) => x[1]), ...uti.map((x) => x.suma), 1);
  const luni = chei.map((k) => ({ k, v: sum(ex([k])) + sum(rd([k])) }));
  const maxL = Math.max(...luni.map((x) => x.v), 1);

  function descarca() {
    const rows = [['Tip', 'Denumire', 'Perioadă', 'Sumă (lei)', 'Consum', 'Unitate']];
    ex(chei).forEach((e) => rows.push(['Cheltuială', e.description, formatData(e.expense_date), fmt(e.amount), '', '']));
    rd(chei).forEach((r) => {
      const u = utilities.find((x) => x.id === r.utility_id);
      rows.push(['Utilitate', u?.name || '', r.period.slice(0, 7), fmt(r.amount), r.consumption != null ? fmt(r.consumption) : '', u?.unit || '']);
    });
    venChei.forEach((x) => rows.push(['Venit', x.description, formatData(x.income_date), fmt(x.amount), '', '']));
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `lifehub365-${chei[0]}.csv`;
    a.click();
  }

  return (
    <>
      <h2 className="only-print">{t('rap.titlu_print')} · {titlu}</h2>
      <div className="no-print"><Pescurt expenses={[...expenses, ...readings.filter((r) => !(r.note || '').startsWith('exp:')).map((r) => ({ expense_date: r.period, amount: r.amount, label: utilities.find((u) => u.id === r.utility_id)?.name }))]} incomes={incomes} cats={cats} bills={bills} budgets={budgets} goals={goals} /></div>
      <div className="seg">
        {['luna', 'semestru', 'an'].map((k) => <button key={k} className={mod === k ? 'on' : ''} onClick={() => { setMod(k); setOff(0); }}>{t('rap.' + k)}</button>)}
      </div>
      <div className="nav-per">
        <button className="ghost" onClick={() => setOff(off - 1)} aria-label="‹">‹</button>
        <b>{titlu}</b>
        <button className="ghost" disabled={off >= 0} onClick={() => setOff(off + 1)} aria-label="›">›</button>
      </div>
      <section className="hero mini">
        <p>{t('rap.total')}</p>
        <strong>{formatLei(tot)}</strong>
        {dif !== null && <span className={`chip ${dif > 0 ? 'up' : 'down'}`}>{dif > 0 ? '+' : ''}{dif}% {t('rap.fata_de')}</span>}
      </section>
      <div className="tiles">
        <div className="tile"><small>{t('rap.venituri')}</small><b className="pos">{formatLei(totVen)}</b></div>
        <div className="tile"><small>{t('rap.ramas')}</small><b className={totVen - tot < 0 ? 'neg' : 'pos'}>{formatLei(totVen - tot)}</b></div>
        <div className="tile"><small>{t('rap.cheltuieli')}</small><b>{formatLei(totEx)}</b></div>
        <div className="tile"><small>{t('rap.utilitati')}</small><b>{formatLei(totUt)}</b></div>
      </div>

      {count > 1 && (<>
        <h2>{t('rap.pe_luni')}</h2>
        <div className="card chart">
          {luni.map((x) => (
            <div key={x.k} className="bar"><small className="bv">{x.v > 0 && count <= 6 ? Math.round(x.v).toLocaleString('ro-RO') : ''}</small><i style={{ height: `${Math.max((x.v / maxL) * 100, 3)}%` }} /><span>{luna(x.k, 'short')}</span></div>))}
        </div>
      </>)}

      <h2>{t('rap.pe_categorii')}</h2>
      {cat.length ? (
        <ul className="card">{cat.map(([n, v]) => (
          <li key={n} className="col"><span className="rowb"><span>{n}</span><span className="sum">{formatLei(v)}</span></span>
            <span className="hb"><i style={{ width: `${(v / maxB) * 100}%` }} /></span></li>))}</ul>
      ) : <p className="muted">{t('rap.gol')}</p>}

      <h2>{t('rap.pe_utilitati')}</h2>
      {uti.length ? (
        <ul className="card">{uti.map((x) => (
          <li key={x.nume} className="col"><span className="rowb"><span>{x.nume}{x.unit ? <small> · {x.consum.toLocaleString('ro-RO', { maximumFractionDigits: 1 })} {x.unit}</small> : null}</span>
            <span className="sum">{formatLei(x.suma)}</span></span>
            <span className="hb alt"><i style={{ width: `${(x.suma / maxB) * 100}%` }} /></span></li>))}</ul>
      ) : <p className="muted">{t('rap.gol')}</p>}

      <button className="wide no-print" onClick={descarca}>{t('rap.descarca')}</button>
      <button className="wide ghost no-print" onClick={() => window.print()}>{t('rap.pdf')}</button>
    </>
  );
}
