'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi, num, lunaNume } from '@/lib/format';
import Foaie from './Foaie';
import Gol from './Stari';

const TIPURI = {
  apa: { icon: '💧', unit: 'm³' },
  electricitate: { icon: '⚡', unit: 'kWh' },
  gaze: { icon: '🔥', unit: 'm³' },
  internet_tv: { icon: '📡' },
  telefonie: { icon: '📱' },
  intretinere: { icon: '🏢' },
  salubritate: { icon: '♻️' },
  altele: { icon: '🧾' },
};
const total = (c, p, f, v) => Math.round((num(c) * num(p) + num(f)) * (1 + num(v) / 100) * 100) / 100;
const luna = (d) => new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d.slice(0, 7) + '-01T00:00:00Z'));

export default function Utilitati({ hh, user, utilities, readings, reminders, reload, setErr, sel, setSel }) {
  const [filtru, setFiltru] = useState('toate');
  const [nou, setNou] = useState(false);
  const lista = utilities.filter((u) => filtru === 'toate' || u.kind === filtru);
  const u = utilities.find((x) => x.id === sel);

  if (u) {
    return <Detaliu key={u.id} u={u} hh={hh} readings={readings.filter((r) => r.utility_id === u.id)}
      reminders={reminders.filter((r) => r.utility_id === u.id)} reload={reload} setErr={setErr} inapoi={() => setSel(null)} />;
  }
  return (
    <>
      <div className="chips">
        {['toate', ...Object.keys(TIPURI)].map((k) => (
          <button key={k} className={filtru === k ? 'on' : ''} onClick={() => setFiltru(k)}>
            {k === 'toate' ? t('util.toate') : `${TIPURI[k].icon} ${t('util.tip.' + k)}`}
          </button>))}
      </div>
      <button className="wide" onClick={() => setNou(!nou)}>{t('util.adauga')}</button>
      <Foaie deschis={nou} titlu={t('util.adauga')} inchide={() => setNou(false)}>
        <Nou hh={hh} user={user} reload={reload} setErr={setErr} setSel={setSel} inchide={() => setNou(false)} />
      </Foaie>
      {lista.length ? lista.map((x) => {
        const ult = readings.find((r) => r.utility_id === x.id);
        return (
          <button key={x.id} className="util" onClick={() => setSel(x.id)}>
            <span className="ico">{TIPURI[x.kind].icon}</span>
            <span className="info"><b>{x.name}</b><small>{ult ? luna(ult.period) : t('util.fara_citiri')}</small></span>
            <span className="sum">{ult ? formatLei(ult.amount) : ''}</span>
          </button>);
      }) : <Gol ic="⚡" titlu={t('gol.utilitati.t')} text={t('gol.utilitati.d')} buton={t('gol.utilitati.b')} onClick={() => setNou(true)} />}
    </>
  );
}

function Nou({ hh, user, reload, setErr, setSel, inchide }) {
  const [f, setF] = useState({ kind: 'apa', name: '', unit: 'm³', unit_price: '', fixed_fee: '', vat_rate: '0', meter_label: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const metrat = !!TIPURI[f.kind].unit;
  const alege = (e) => setF({ ...f, kind: e.target.value, unit: TIPURI[e.target.value].unit || '' });

  async function salveaza(e) {
    e.preventDefault();
    const { data, error } = await supabase.from('utilities').insert({
      household_id: hh, kind: f.kind, name: f.name || t('util.tip.' + f.kind), unit: metrat ? f.unit : null,
      unit_price: metrat ? num(f.unit_price) : 0, fixed_fee: num(f.fixed_fee), vat_rate: num(f.vat_rate),
      meter_label: f.meter_label || null, created_by: user.id,
    }).select('id').single();
    if (error) return setErr(errMsg(error));
    await reload(); inchide(); setSel(data.id);
  }

  return (
    <form onSubmit={salveaza}>
      <label>{t('util.tip_label')}
        <select value={f.kind} onChange={alege}>{Object.keys(TIPURI).map((k) => <option key={k} value={k}>{t('util.tip.' + k)}</option>)}</select></label>
      <label>{t('util.nume')}<input value={f.name} onChange={set('name')} placeholder={t('util.tip.' + f.kind)} /></label>
      {metrat && <>
        <label>{t('util.unitate')}<select value={f.unit} onChange={set('unit')}><option>kWh</option><option>m³</option></select></label>
        <label>{`${t('util.pret')} / ${f.unit}`}<input inputMode="decimal" required value={f.unit_price} onChange={set('unit_price')} /></label>
        <label>{t('util.taxa')}<input inputMode="decimal" value={f.fixed_fee} onChange={set('fixed_fee')} /></label>
        <label>{t('util.contor')}<input value={f.meter_label} onChange={set('meter_label')} /></label></>}
      {!metrat && <label>{t('util.taxa_fix')}<input inputMode="decimal" required value={f.fixed_fee} onChange={set('fixed_fee')} /></label>}
      <label>{t('util.tva')}<input inputMode="decimal" value={f.vat_rate} onChange={set('vat_rate')} /><small>{t('util.tva_ajutor')}</small></label>
      <button>{t('util.salveaza')}</button>
    </form>
  );
}

function Detaliu({ u, hh, readings, reminders, reload, setErr, inapoi }) {
  const metrat = !!u.unit;
  const ult = readings[0], prec = readings[1];
  const dif = ult && prec && Number(prec.amount) > 0 ? Math.round(((ult.amount - prec.amount) / prec.amount) * 100) : null;
  const ultimele = readings.slice(0, 3).filter((r) => r.consumption != null);
  const mediu = ultimele.length ? ultimele.reduce((s, r) => s + Number(r.consumption), 0) / ultimele.length : null;
  const estimare = metrat ? (mediu != null ? total(mediu, u.unit_price, u.fixed_fee, u.vat_rate) : null) : total(0, 0, u.fixed_fee, u.vat_rate);

  const [pret, setPret] = useState(String(u.unit_price));
  const [taxa, setTaxa] = useState(String(u.fixed_fee));
  const [r, setR] = useState({ luna: azi().slice(0, 7), index: '', consum: '' });
  const [m, setM] = useState({ kind: 'meter', day: '25', title: '' });
  const [fo, setFo] = useState(null);

  async function actualizeaza(e) {
    e.preventDefault();
    const p = num(pret), f = num(taxa);
    const r1 = await supabase.from('utilities').update({ unit_price: p, fixed_fee: f }).eq('id', u.id);
    if (r1.error) return setErr(errMsg(r1.error));
    await Promise.all(readings.filter((x) => !x.paid).map((x) =>
      supabase.from('utility_readings').update({ unit_price: p, fixed_fee: f, amount: total(x.consumption, p, f, x.vat_rate) }).eq('id', x.id)));
    setFo(null); reload();
  }

  function consum() {
    if (r.consum !== '') return num(r.consum);
    if (r.index !== '') {
      const ant = readings.find((x) => x.period.slice(0, 7) < r.luna && x.meter_index != null);
      return ant ? Math.max(num(r.index) - Number(ant.meter_index), 0) : null;
    }
    return null;
  }
  const c = metrat ? consum() : 0;
  const previzualizare = c == null ? null : total(c, u.unit_price, u.fixed_fee, u.vat_rate);

  async function adaugaCitire(e) {
    e.preventDefault();
    if (c == null) return setErr(t('util.eroare_consum'));
    const { error } = await supabase.from('utility_readings').upsert({
      utility_id: u.id, household_id: hh, period: r.luna + '-01', meter_index: r.index !== '' ? num(r.index) : null,
      consumption: metrat ? c : null, unit_price: u.unit_price, fixed_fee: u.fixed_fee, vat_rate: u.vat_rate,
      amount: total(c, u.unit_price, u.fixed_fee, u.vat_rate),
    }, { onConflict: 'utility_id,period' });
    if (error) return setErr(errMsg(error));
    setR({ ...r, index: '', consum: '' }); setFo(null); reload();
  }
  async function plateste(x) { await supabase.from('utility_readings').update({ paid: !x.paid }).eq('id', x.id); reload(); }
  async function sterge(id) { await supabase.from('utility_readings').delete().eq('id', id); reload(); }
  async function adaugaMemento(e) {
    e.preventDefault();
    const { error } = await supabase.from('reminders').insert({ household_id: hh, utility_id: u.id, kind: m.kind, title: m.title || null, day_of_month: Number(m.day) });
    if (error) return setErr(errMsg(error));
    setM({ ...m, title: '' }); setFo(null); reload();
  }
  async function stergeMemento(id) { await supabase.from('reminders').delete().eq('id', id); reload(); }
  async function stergeUtil() {
    if (!window.confirm(t('util.confirma_sterge'))) return;
    await supabase.from('utilities').delete().eq('id', u.id); await reload(); inapoi();
  }

  return (
    <>
      <button className="ghost" onClick={inapoi}>‹ {t('nav.utilitati')}</button>
      <section className="hero mini">
        <p>{TIPURI[u.kind].icon} {u.name}{u.meter_label ? ` · ${u.meter_label}` : ''}</p>
        <strong>{formatLei(ult ? ult.amount : estimare || 0)}</strong>
        {dif !== null && <span className={`chip ${dif > 0 ? 'up' : 'down'}`}>{dif > 0 ? '+' : ''}{dif}% {t('util.fata_de_prev')}</span>}
      </section>
      <div className="tiles">
        <div className="tile"><small>{t('util.estimare')}</small><b>{estimare != null ? formatLei(estimare) : '—'}</b></div>
        {metrat && <div className="tile"><small>{t('util.consum_mediu')}</small>
          <b>{mediu != null ? `${mediu.toLocaleString('ro-RO', { maximumFractionDigits: 1 })} ${u.unit}` : '—'}</b></div>}
      </div>

      {readings.length > 1 && (<>
        <h2>{t('util.evolutie')}</h2>
        <div className="card chart">{readings.slice(0, 6).reverse().map((x) => {
          const mx = Math.max(...readings.slice(0, 6).map((r) => Number(r.amount)), 1);
          return (
            <div key={x.id} className="bar">
              <small className="bv">{Math.round(x.amount).toLocaleString('ro-RO')}</small>
              <i style={{ height: `${Math.max((Number(x.amount) / mx) * 100, 4)}%` }} />
              <span>{lunaNume(x.period.slice(0, 7), 'short')}</span>
            </div>);
        })}</div>
      </>)}
      <div className="actrow">
        <button onClick={() => setFo('citire')}>{t('util.citire')}</button>
        <button className="ghost" onClick={() => setFo('pret')}>{t('util.actualizeaza_pret')}</button>
        <button className="ghost" onClick={() => setFo('memento')}>{t('util.memento_adauga')}</button>
      </div>
      <Foaie deschis={fo === 'citire'} titlu={t('util.citire')} inchide={() => setFo(null)}>
      <form onSubmit={adaugaCitire}>
        <label>{t('util.luna')}<input type="month" required value={r.luna} onChange={(e) => setR({ ...r, luna: e.target.value })} /></label>
        {metrat && <>
          <label>{t('util.index')}<input inputMode="decimal" value={r.index} onChange={(e) => setR({ ...r, index: e.target.value })} /></label>
          <label>{`${t('util.consum')} (${u.unit})`}<input inputMode="decimal" value={r.consum} onChange={(e) => setR({ ...r, consum: e.target.value })} /></label></>}
        {previzualizare != null && <p className="previz">{t('util.total')}: <b>{formatLei(previzualizare)}</b></p>}
        <button>{t('util.salveaza_citire')}</button>
      </form>
      </Foaie>
      <Foaie deschis={fo === 'pret'} titlu={t('util.pret_actual')} inchide={() => setFo(null)}>
      <form onSubmit={actualizeaza}>
        {metrat && <label>{`${t('util.pret')} / ${u.unit}`}<input inputMode="decimal" value={pret} onChange={(e) => setPret(e.target.value)} /></label>}
        <label>{metrat ? t('util.taxa') : t('util.taxa_fix')}<input inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} /></label>
        <small className="muted">{t('util.pret_aplicat')}</small>
        <button>{t('util.actualizeaza_pret')}</button>
      </form>
      </Foaie>

      <h2>{t('util.istoric')}</h2>
      {readings.length ? (
        <ul className="card">{readings.map((x, i) => {
          const veche = readings[i + 1];
          const schimbat = metrat && veche && Number(veche.unit_price) !== Number(x.unit_price);
          return (
            <li key={x.id}>
              <span>{luna(x.period)}<br /><small>{x.consumption != null ? `${Number(x.consumption).toLocaleString('ro-RO')} ${u.unit}` : ''}{schimbat ? ` · ${t('util.pret_modificat')}` : ''}</small></span>
              <span className="sum">{formatLei(x.amount)}<br />
                <button className={x.paid ? 'ghost mini' : 'mini'} onClick={() => plateste(x)}>{x.paid ? t('util.platita') : t('util.marcheaza')}</button>{' '}
                <button className="ghost mini" onClick={() => sterge(x.id)}>{t('common.sterge')}</button></span>
            </li>);
        })}</ul>
      ) : <p className="muted">{t('common.gol')}</p>}

      <h2>{t('util.mementouri')}</h2>
      {reminders.length ? (
        <ul className="card">{reminders.map((x) => (
          <li key={x.id}><span>{x.title || t('memento.tip_' + x.kind)}<br /><small>{t('util.ziua_n', { zi: x.day_of_month })}</small></span>
            <button className="ghost mini" onClick={() => stergeMemento(x.id)}>{t('common.sterge')}</button></li>))}</ul>
      ) : <p className="muted">{t('util.fara_memento')}</p>}
      <Foaie deschis={fo === 'memento'} titlu={t('util.memento_adauga')} inchide={() => setFo(null)}>
      <form onSubmit={adaugaMemento}>
        <label>{t('util.memento_tip')}
          <select value={m.kind} onChange={(e) => setM({ ...m, kind: e.target.value })}>
            {['meter', 'price', 'bill', 'custom'].map((k) => <option key={k} value={k}>{t('memento.tip_' + k)}</option>)}</select></label>
        <label>{t('util.memento_zi')}<input type="number" min="1" max="28" required value={m.day} onChange={(e) => setM({ ...m, day: e.target.value })} /></label>
        <label>{t('util.memento_titlu')}<input value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} /></label>
        <button>{t('util.memento_adauga')}</button>
      </form>
      </Foaie>
      <button className="danger" onClick={stergeUtil}>{t('util.sterge_util')}</button>
    </>
  );
}
