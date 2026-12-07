'use client';
import { t } from '@/lib/t';
import { formatLei, azi, lunaNume } from '@/lib/format';
import { useCount, iconCat, culoareCat } from '@/lib/ui';
import Casa3D from './Casa3D';
import { ListaAlerte } from './Notificari';

export default function Acasa({ expenses, expenseRaw, incomes, bills, members, cats, budgets, utilities, readings, user, alerte, deschide, faGata, toateAlertele, slot }) {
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

  return (
    <>
      {nume && <p className="salut">{t('home.salut', { nume })}</p>}
      <section className="hero">
        <p>{ven > 0 ? t('home.ramas') : t('home.luna')} · {lunaNume(acum)}</p>
        <strong className={ven > 0 && ramas < 0 ? 'minus' : ''}>{formatLei(afis)}</strong>
        {folosit !== null
          ? <><span className="meter"><i style={{ width: `${Math.min(folosit, 100)}%` }} /></span><small className="hero-n">{t('home.folosit', { p: folosit })}</small></>
          : <small className="hero-n">{t('home.fara_venit')}</small>}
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

      {alerte.length > 0 && (<>
        <h2>{t('home.alerte')}{toateAlertele > alerte.length ? ` (${toateAlertele})` : ''}</h2>
        <ListaAlerte lista={alerte} deschide={deschide} faGata={faGata} />
      </>)}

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
