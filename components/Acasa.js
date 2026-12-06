'use client';
import { t } from '@/lib/t';
import { formatLei, formatData, azi, lunaNume } from '@/lib/format';
import { useCount, CULORI_UTIL } from '@/lib/ui';
import Casa3D from './Casa3D';
import { ListaAlerte } from './Notificari';

const CULORI = ['#3DDC97', '#6C8CFF', '#FFB547', '#FF7A8A', '#A78BFA'];

export default function Acasa({ expenses, expenseRaw, incomes, bills, members, cats, budgets, utilities, readings, user, alerte, deschide, faGata, toateAlertele }) {
  const nume = (members.find((m) => m.user_id === user.id)?.name || '').split(' ')[0];
  const acum = azi().slice(0, 7);
  const [y, m] = acum.split('-').map(Number);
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
  const afis = useCount(curent);
  const tilt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.transform = `perspective(900px) rotateY(${px * 8}deg) rotateX(${-py * 8}deg)`;
  };
  const reset = (e) => { e.currentTarget.style.transform = ''; };

  const pe = {};
  expenses.filter((e) => luna(e) === acum).forEach((e) => {
    const n = e.label || cats.find((c) => c.id === e.category_id)?.name || t('exp.fara_cat');
    pe[n] = (pe[n] || 0) + Number(e.amount);
  });
  const top = Object.entries(pe).sort((x, z) => z[1] - x[1]).slice(0, 5);
  const C = 2 * Math.PI * 40;
  let off = 0;

  const deplata = bills.filter((b) => !b.paid);
  const sumaDeplata = deplata.reduce((s, b) => s + Number(b.amount || 0), 0);
  const urm = deplata.slice(0, 4);
  const zi = (d) => d.slice(8, 10);

  const valori = readings.filter((r) => r.period.slice(0, 7) === acum).map((r) => {
    const u = utilities.find((x) => x.id === r.utility_id);
    return u ? { nume: u.name, kind: u.kind, valoare: Number(r.amount) } : null;
  }).filter(Boolean);

  const cheltCat = {};
  expenseRaw.filter((e) => e.category_id && luna(e) === acum).forEach((e) => { cheltCat[e.category_id] = (cheltCat[e.category_id] || 0) + Number(e.amount); });
  const bug = budgets.map((b) => ({ nume: cats.find((c) => c.id === b.category_id)?.name, limita: Number(b.monthly_limit), chelt: cheltCat[b.category_id] || 0 }))
    .filter((x) => x.nume && x.limita > 0).sort((a, b) => b.chelt / b.limita - a.chelt / a.limita).slice(0, 3);

  return (
    <>
      {nume && <p className="salut">{t('home.salut', { nume })}</p>}
      {alerte.length > 0 && (<>
        <h2>{t('home.alerte')}{toateAlertele > alerte.length ? ` (${toateAlertele})` : ''}</h2>
        <ListaAlerte lista={alerte} deschide={deschide} faGata={faGata} />
      </>)}

      <section className="hero" onPointerMove={tilt} onPointerLeave={reset}>
        <p>{t('home.luna')} · {lunaNume(acum)}</p>
        <strong>{formatLei(afis)}</strong>
        {dif !== null && <span className={`chip ${dif > 0 ? 'up' : 'down'}`}>{dif > 0 ? '+' : ''}{dif}% {t('home.fata_de')}</span>}
        <div className="bars" aria-label={t('home.ultimele6')}>
          {serie.map((x, i) => (
            <div key={x.k} className="bar">
              <i className={i === 5 ? 'now' : ''} style={{ height: `${Math.max((x.v / max) * 100, 4)}%` }} />
              <span>{lunaNume(x.k, 'short')}</span>
            </div>))}
        </div>
      </section>

      <div className="tiles">
        <div className="tile"><small>{t('home.venituri')}</small><b className="pos">{formatLei(ven)}</b></div>
        <div className="tile"><small>{t('home.ramas')}</small><b className={ramas < 0 ? 'neg' : 'pos'}>{formatLei(ramas)}</b></div>
        <div className="tile"><small>{t('home.neplatite')}</small><b>{deplata.length}</b><span>{formatLei(sumaDeplata)}</span></div>
        <div className="tile"><small>{t('home.luna_trecuta')}</small><b>{formatLei(trecut)}</b></div>
      </div>

      <Casa3D valori={valori} />

      {bug.length > 0 && (<>
        <h2>{t('home.bugete')}</h2>
        <ul className="card">{bug.map((x) => {
          const r = x.chelt / x.limita;
          return (
            <li key={x.nume} className="col">
              <span className="rowb"><span>{x.nume}</span><span className="sum">{formatLei(x.chelt)} / {formatLei(x.limita)}</span></span>
              <span className={`prog ${r >= 1 ? 'bad' : r >= 0.8 ? 'warn' : ''}`}><i style={{ width: `${Math.min(r * 100, 100)}%` }} /></span>
            </li>);
        })}</ul>
      </>)}

      <h2>{t('home.pe_categorii')}</h2>
      {top.length && curent > 0 ? (
        <div className="card cat">
          <svg viewBox="0 0 100 100" className="donut" role="img" aria-label={t('home.pe_categorii')}>
            <circle cx="50" cy="50" r="40" fill="none" stroke="var(--line)" strokeWidth="14" />
            {top.map(([n, v], i) => {
              const len = (C * v) / curent;
              const el = <circle key={n} cx="50" cy="50" r="40" fill="none" stroke={CULORI[i]} strokeWidth="14" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 50 50)" />;
              off += len;
              return el;
            })}
          </svg>
          <ul>{top.map(([n, v], i) => (
            <li key={n}><span><i className="dot" style={{ background: CULORI[i] }} />{n}</span><span className="sum">{formatLei(v)}</span></li>))}</ul>
        </div>
      ) : <p className="muted">{t('home.fara_date')}</p>}

      <h2>{t('home.urmatoarele')}</h2>
      {urm.length ? (
        <ul className="card">{urm.map((b) => (
          <li key={b.id}>
            <span className="row"><span className={`datec ${b.due_date < azi() ? 'late' : ''}`}><b>{zi(b.due_date)}</b>{lunaNume(b.due_date.slice(0, 7), 'short')}</span>{b.title}</span>
            <span className="sum">{b.amount != null ? formatLei(b.amount) : ''}</span>
          </li>))}</ul>
      ) : <p className="muted">{t('home.nicio')}</p>}
    </>
  );
}
