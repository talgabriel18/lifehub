'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { azi, formatLei, formatData, formatOra, lunaNume, ziBuc, bucIso } from '@/lib/format';
import Foaie from './Foaie';
import { sarbatori } from '@/lib/analiza';

const ZILE = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export default function Calendar({ hh, user, events, bills, documents, reminders, utilities, reload, setErr, start }) {
  const [luna, setLuna] = useState(azi().slice(0, 7));
  const [zi, setZi] = useState(azi());
  const gol = { id: null, title: '', ora: '', notes: '' };
  const [f, setF] = useState(gol);
  const [arata, setArata] = useState(!!start);
  useEffect(() => { if (start) setArata(true); }, [start]);
  const inchide = () => { setArata(false); setF(gol); };
  const [y, m] = luna.split('-').map(Number);
  const nZile = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offs = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const muta = (n) => setLuna(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));

  const dePeZi = (d) => {
    const out = [];
    const sb = sarbatori(Number(d.slice(0, 4)))[d];
    if (sb) out.push({ tip: 'sarb', id: 's' + d, titlu: '🇷🇴 ' + sb });
    events.filter((e) => ziBuc(e.starts_at) === d).forEach((e) => out.push({ tip: 'ev', id: e.id, titlu: e.title, ora: e.all_day ? '' : formatOra(e.starts_at), ev: e }));
    bills.filter((b) => !b.paid && b.due_date === d).forEach((b) => out.push({ tip: 'bill', id: b.id, titlu: b.title, suma: b.amount }));
    documents.filter((x) => x.expires_on === d).forEach((x) => out.push({ tip: 'doc', id: x.id, titlu: x.title }));
    reminders.filter((r) => r.active && r.day_of_month === Number(d.slice(8))).forEach((r) =>
      out.push({ tip: 'mem', id: r.id, titlu: r.title || t('memento.tip_' + r.kind), sub: utilities.find((u) => u.id === r.utility_id)?.name }));
    return out.sort((a, b) => (a.ora || '').localeCompare(b.ora || ''));
  };

  async function salveaza(e) {
    e.preventDefault();
    const row = { title: f.title, starts_at: bucIso(zi, f.ora || '00:00'), all_day: !f.ora, notes: f.notes || null };
    const r = f.id ? await supabase.from('events').update(row).eq('id', f.id) : await supabase.from('events').insert({ ...row, household_id: hh, created_by: user.id });
    if (r.error) return setErr(errMsg(r.error));
    inchide(); reload();
  }
  async function sterge(id) { await supabase.from('events').delete().eq('id', id); inchide(); reload(); }

  const dezi = dePeZi(zi);
  return (
    <>
      <div className="nav-per">
        <button className="ghost" onClick={() => muta(-1)} aria-label="‹">‹</button>
        <b>{lunaNume(luna)} {y}</b>
        <button className="ghost" onClick={() => muta(1)} aria-label="›">›</button>
      </div>
      <div className="cal">
        {ZILE.map((z, i) => <span key={i} className="h">{z}</span>)}
        {Array.from({ length: offs }, (_, i) => <span key={'g' + i} />)}
        {Array.from({ length: nZile }, (_, i) => {
          const d = `${luna}-${String(i + 1).padStart(2, '0')}`;
          const tipuri = [...new Set(dePeZi(d).map((x) => x.tip))];
          return (
            <button key={d} className={`${d === azi() ? 'azi' : ''} ${d === zi ? 'sel' : ''}`} onClick={() => { setZi(d); setF(gol); }}>
              {i + 1}
              <span className="dots">{tipuri.map((k) => <i key={k} className={'d-' + k} />)}</span>
            </button>);
        })}
      </div>
      <div className="legenda cal-leg">
        <span><i className="d-ev" />{t('cal.leg_ev')}</span><span><i className="d-bill" />{t('cal.leg_bill')}</span>
        <span><i className="d-doc" />{t('cal.leg_doc')}</span><span><i className="d-mem" />{t('cal.leg_mem')}</span><span><i className="d-sarb" />{t('cal.leg_sarb')}</span>
      </div>

      <div className="bar-top"><h2>{formatData(zi)}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('cal.adauga')}>+</button></div>
      {dezi.length ? (
        <ul className="card">{dezi.map((x) => (
          <li key={x.tip + x.id}>
            <span className="row"><i className={'dot d-' + x.tip} />
              <span>{x.ora ? `${x.ora} · ` : ''}{x.titlu}{x.sub ? <small> · {x.sub}</small> : null}</span></span>
            {x.tip === 'bill' && x.suma != null && <span className="sum">{formatLei(x.suma)}</span>}
            {x.tip === 'ev' && <span className="acts">
              <button className="ghost mini" onClick={() => setF({ id: x.id, title: x.ev.title, ora: x.ora, notes: x.ev.notes || '' })}>{t('common.modifica')}</button>{' '}
              <button className="ghost mini" onClick={() => sterge(x.id)}>{t('common.sterge')}</button></span>}
          </li>))}</ul>
      ) : <p className="muted">{t('cal.nimic')}</p>}

      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('tr.editeaza') : t('cal.ev_nou')} inchide={inchide}>
      <form onSubmit={salveaza}>
        <label>{t('cal.ev_titlu')}<input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>{t('cal.ora')}<input type="time" value={f.ora} onChange={(e) => setF({ ...f, ora: e.target.value })} /></label>
        <label>{t('doc.note')}<input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        <button>{f.id ? t('tr.salveaza') : t('cal.adauga')}</button>
        {f.id && <button type="button" className="danger" onClick={() => sterge(f.id)}>{t('common.sterge')}</button>}
      </form>
      </Foaie>
    </>
  );
}
