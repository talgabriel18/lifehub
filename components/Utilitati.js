'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi, num, lunaNume } from '@/lib/format';
import Foaie from './Foaie';
import Gol from './Stari';

// Exact 5 secțiuni: Electricitate, Apă, Gaze (cu preț pe unitate), Internet + TV și Abonamente (preț fix)
const SEC = { electricitate: { ic: '⚡', unit: 'kWh' }, apa: { ic: '💧', unit: 'm³' }, gaze: { ic: '🔥', unit: 'm³' }, internet_tv: { ic: '📡' }, altele: { ic: '🔁' } };
const PROPRII = ['electricitate', 'apa', 'gaze', 'internet_tv'];
const sectiuneaLui = (u) => (PROPRII.includes(u.kind) ? u.kind : 'altele');   // orice altceva intră la Abonamente
const total = (c, p, f, v) => Math.round((num(c) * num(p) + num(f)) * (1 + num(v) / 100) * 100) / 100;
const luna = (d) => new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d.slice(0, 7) + '-01T00:00:00Z'));
const pretTxt = (v) => Number(v).toFixed(2).replace('.', ',');
const iconAbon = (n) => (/netflix|hbo|disney|prime|youtube|max/i.test(n) ? '🎬' : /spotify|deezer|apple music|tidal/i.test(n) ? '🎵' : /icloud|google|dropbox|drive|onedrive/i.test(n) ? '☁️' : /sala|gym|fitness|world class/i.test(n) ? '🏋️' : /telefon|orange|vodafone|digi|telekom|cosmote/i.test(n) ? '📱' : '🔁');

// prima factură a lunii pentru o utilitate cu preț fix
async function lunaFixa(hh, id, fee, vat = 0) {
  return supabase.from('utility_readings').upsert({
    utility_id: id, household_id: hh, period: azi().slice(0, 7) + '-01', consumption: null, unit_price: 0, fixed_fee: fee, vat_rate: vat, amount: total(0, 0, fee, vat),
  }, { onConflict: 'utility_id,period', ignoreDuplicates: true });
}

export default function Utilitati({ hh, user, utilities, readings, reminders, reload, setErr, sel, anunta }) {
  const deLa = utilities.find((u) => u.id === sel);
  const [sec, setSec] = useState(deLa ? sectiuneaLui(deLa) : 'electricitate');
  const comune = { hh, user, reload, setErr, anunta };
  return (
    <>
      <div className="sec-tabs">
        {Object.keys(SEC).map((k) => (
          <button key={k} className={sec === k ? 'on' : ''} onClick={() => setSec(k)}><span>{SEC[k].ic}</span>{t('util.sec.' + k)}</button>))}
      </div>
      {sec === 'altele'
        ? <Abonamente lista={utilities.filter((u) => sectiuneaLui(u) === 'altele')} {...comune} />
        : <Sectiune key={sec} kind={sec} u={utilities.find((u) => u.kind === sec)} readings={readings} reminders={reminders} {...comune} />}
    </>
  );
}

function Sectiune({ kind, u, readings, reminders, ...comune }) {
  const metrat = !!SEC[kind].unit;
  const gata = u && (metrat ? Number(u.unit_price) > 0 : Number(u.fixed_fee) > 0);
  if (!gata) return <Setup kind={kind} u={u} {...comune} />;
  return <Detaliu key={u.id} u={u} readings={readings.filter((r) => r.utility_id === u.id)} reminders={reminders.filter((r) => r.utility_id === u.id)} {...comune} />;
}

// Prima configurare: prețul pe unitate (kWh / m³) sau prețul fix lunar
function Setup({ kind, u, hh, user, reload, setErr, anunta }) {
  const cfg = SEC[kind], metrat = !!cfg.unit;
  const [pret, setPret] = useState('');
  const [taxa, setTaxa] = useState('');
  async function salveaza(e) {
    e.preventDefault();
    const row = { unit: cfg.unit || null, unit_price: metrat ? num(pret) : 0, fixed_fee: metrat ? num(taxa) : num(pret), vat_rate: 0 };
    if (!(metrat ? row.unit_price > 0 : row.fixed_fee > 0)) return setErr(t('util.eroare_pret'));
    let id = u?.id;
    if (u) {
      const r = await supabase.from('utilities').update(row).eq('id', u.id);
      if (r.error) return setErr(errMsg(r.error));
    } else {
      const r = await supabase.from('utilities').insert({ ...row, household_id: hh, kind, name: t('util.sec.' + kind), created_by: user.id }).select('id').single();
      if (r.error) return setErr(errMsg(r.error));
      id = r.data.id;
    }
    if (!metrat) await lunaFixa(hh, id, row.fixed_fee);
    await reload(); if (anunta) anunta(t('toast.salvat'));
  }
  return (
    <div className="card setup">
      <span className="gol-ic">{cfg.ic}</span>
      <h2>{t('util.sec.' + kind)}</h2>
      <p className="muted">{metrat ? t('util.setup_m', { unit: cfg.unit }) : t('util.setup_f')}</p>
      <form onSubmit={salveaza}>
        <label>{metrat ? `${t('util.pret')} / ${cfg.unit}` : t('util.pret_lunar')}<input required autoComplete="off" inputMode="decimal" value={pret} onChange={(e) => setPret(e.target.value)} /></label>
        {metrat && <label>{t('util.taxa')}<input inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} /></label>}
        <button>{t('util.salveaza')}</button>
      </form>
    </div>
  );
}

function Detaliu({ u, hh, readings, reminders, reload, setErr, anunta }) {
  const sec = sectiuneaLui(u);
  const metrat = !!u.unit;
  const ult = readings[0], prec = readings[1];
  const dif = ult && prec && Number(prec.amount) > 0 ? Math.round(((ult.amount - prec.amount) / prec.amount) * 100) : null;
  const ultimele = readings.slice(0, 3).filter((r) => r.consumption != null);
  const mediu = ultimele.length ? ultimele.reduce((s, r) => s + Number(r.consumption), 0) / ultimele.length : null;
  const estimare = metrat ? (mediu != null ? total(mediu, u.unit_price, u.fixed_fee, u.vat_rate) : null) : total(0, 0, u.fixed_fee, u.vat_rate);

  const [pret, setPret] = useState(String(metrat ? u.unit_price : u.fixed_fee));
  const [taxa, setTaxa] = useState(String(u.fixed_fee));
  const [r, setR] = useState({ luna: azi().slice(0, 7), index: '', consum: '' });
  const [m, setM] = useState({ kind: 'meter', day: '25', title: '' });
  const [fo, setFo] = useState(null);
  const toast = () => { if (anunta) anunta(t('toast.salvat')); };

  async function actualizeaza(e) {
    e.preventDefault();
    const p = metrat ? num(pret) : 0, f = metrat ? num(taxa) : num(pret);
    const r1 = await supabase.from('utilities').update({ unit_price: p, fixed_fee: f }).eq('id', u.id);
    if (r1.error) return setErr(errMsg(r1.error));
    await Promise.all(readings.filter((x) => !x.paid).map((x) =>
      supabase.from('utility_readings').update({ unit_price: p, fixed_fee: f, amount: total(x.consumption, p, f, x.vat_rate) }).eq('id', x.id)));
    setFo(null); reload(); toast();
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
      consumption: c, unit_price: u.unit_price, fixed_fee: u.fixed_fee, vat_rate: u.vat_rate, amount: total(c, u.unit_price, u.fixed_fee, u.vat_rate),
    }, { onConflict: 'utility_id,period' });
    if (error) return setErr(errMsg(error));
    setR({ ...r, index: '', consum: '' }); reload(); toast();
  }
  async function plateste(x) { await supabase.from('utility_readings').update({ paid: !x.paid }).eq('id', x.id); reload(); }
  async function sterge(id) { await supabase.from('utility_readings').delete().eq('id', id); reload(); }
  async function adaugaMemento(e) {
    e.preventDefault();
    const { error } = await supabase.from('reminders').insert({ household_id: hh, utility_id: u.id, kind: m.kind, title: m.title || null, day_of_month: Number(m.day) });
    if (error) return setErr(errMsg(error));
    setM({ ...m, title: '' }); setFo(null); reload(); toast();
  }
  async function stergeMemento(id) { await supabase.from('reminders').delete().eq('id', id); reload(); }
  async function stergeUtil() {
    if (!window.confirm(t('util.confirma_sterge'))) return;
    await supabase.from('utilities').delete().eq('id', u.id); reload();
  }

  return (
    <>
      <section className="hero mini">
        <p>{SEC[sec].ic} {t('util.sec.' + sec)}</p>
        <strong>{formatLei(ult ? ult.amount : estimare || 0)}</strong>
        {dif !== null && <span className={`chip ${dif > 0 ? 'up' : 'down'}`}>{dif > 0 ? '+' : ''}{dif}% {t('util.fata_de_prev')}</span>}
        <div className="pretpill">
          <span>{t('util.pret_curent', { pret: metrat ? `${pretTxt(u.unit_price)} lei/${u.unit}` : formatLei(u.fixed_fee) })}</span>
          <button className="mini" onClick={() => setFo('pret')}>{t('util.schimba')}</button>
        </div>
      </section>

      {metrat ? (
        <form className="card calc" onSubmit={adaugaCitire}>
          <h2>{t('util.calc')}</h2>
          <label>{t('util.consum_q', { unit: u.unit })}<input inputMode="decimal" autoComplete="off" value={r.consum} onChange={(e) => setR({ ...r, consum: e.target.value })} /></label>
          <label>{t('util.index_alt')}<input inputMode="decimal" autoComplete="off" value={r.index} onChange={(e) => setR({ ...r, index: e.target.value })} /></label>
          <label>{t('util.luna')}<input type="month" required value={r.luna} onChange={(e) => setR({ ...r, luna: e.target.value })} /></label>
          <div className="calc-tot"><small>{t('util.total_factura')}</small><b>{previzualizare != null ? formatLei(previzualizare) : '—'}</b></div>
          <button>{t('util.salveaza_factura')}</button>
        </form>
      ) : <div className="card ang"><small>{t('util.auto_lunar', { suma: formatLei(total(0, 0, u.fixed_fee, u.vat_rate)) })}</small></div>}

      {metrat && (
        <div className="tiles">
          <div className="tile"><small>{t('util.estimare')}</small><b>{estimare != null ? formatLei(estimare) : '—'}</b></div>
          <div className="tile"><small>{t('util.consum_mediu')}</small>
            <b>{mediu != null ? `${mediu.toLocaleString('ro-RO', { maximumFractionDigits: 1 })} ${u.unit}` : '—'}</b></div>
        </div>)}

      {readings.length > 1 && (<>
        <h2>{t('util.evolutie')}</h2>
        <div className="card chart">{readings.slice(0, 6).reverse().map((x) => {
          const mx = Math.max(...readings.slice(0, 6).map((q) => Number(q.amount)), 1);
          return (
            <div key={x.id} className="bar">
              <small className="bv">{Math.round(x.amount).toLocaleString('ro-RO')}</small>
              <i style={{ height: `${Math.max((Number(x.amount) / mx) * 100, 4)}%` }} />
              <span>{lunaNume(x.period.slice(0, 7), 'short')}</span>
            </div>);
        })}</div>
      </>)}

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

      <div className="bar-top"><h2>{t('util.mementouri')}</h2><button className="plus" onClick={() => setFo('memento')} aria-label={t('util.memento_adauga')}>+</button></div>
      {reminders.length ? (
        <ul className="card">{reminders.map((x) => (
          <li key={x.id}><span>{x.title || t('memento.tip_' + x.kind)}<br /><small>{t('util.ziua_n', { zi: x.day_of_month })}</small></span>
            <button className="ghost mini" onClick={() => stergeMemento(x.id)}>{t('common.sterge')}</button></li>))}</ul>
      ) : <p className="muted">{t('util.fara_memento')}</p>}
      <button className="danger wide" onClick={stergeUtil}>{t('util.sterge_config')}</button>

      <Foaie deschis={fo === 'pret'} titlu={t('util.pret_actual')} inchide={() => setFo(null)}>
        <form onSubmit={actualizeaza}>
          <label>{metrat ? `${t('util.pret')} / ${u.unit}` : t('util.pret_lunar')}<input inputMode="decimal" value={pret} onChange={(e) => setPret(e.target.value)} /></label>
          {metrat && <label>{t('util.taxa')}<input inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} /></label>}
          <small className="muted">{t('util.pret_aplicat')}</small>
          <button>{t('util.actualizeaza_pret')}</button>
        </form>
      </Foaie>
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
    </>
  );
}

// Abonamente: mai multe, fiecare cu preț fix lunar
function Abonamente({ lista, hh, user, reload, setErr, anunta }) {
  const gol = { id: null, name: '', price: '' };
  const [f, setF] = useState(gol);
  const [arata, setArata] = useState(false);
  const inchide = () => { setArata(false); setF(gol); };
  const lunar = lista.reduce((s, u) => s + total(0, 0, u.fixed_fee, u.vat_rate), 0);

  async function salveaza(e) {
    e.preventDefault();
    const pret = num(f.price);
    if (!(pret > 0)) return setErr(t('util.eroare_pret'));
    if (f.id) {
      const r = await supabase.from('utilities').update({ name: f.name.trim(), fixed_fee: pret }).eq('id', f.id);
      if (r.error) return setErr(errMsg(r.error));
      await supabase.from('utility_readings').update({ fixed_fee: pret, amount: total(0, 0, pret, 0) }).eq('utility_id', f.id).eq('paid', false);
    } else {
      const r = await supabase.from('utilities').insert({ household_id: hh, kind: 'altele', name: f.name.trim(), unit: null, unit_price: 0, fixed_fee: pret, vat_rate: 0, created_by: user.id }).select('id').single();
      if (r.error) return setErr(errMsg(r.error));
      await lunaFixa(hh, r.data.id, pret);
    }
    inchide(); reload(); if (anunta) anunta(t('toast.salvat'));
  }
  async function sterge() {
    if (!window.confirm(t('util.confirma_sterge'))) return;
    await supabase.from('utilities').delete().eq('id', f.id);
    inchide(); reload();
  }

  return (
    <>
      <div className="bar-top"><h2>{t('util.sec.altele')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      {lista.length > 0 && <div className="card ang"><small>{t('util.abon_total_t')}</small><b>{t('util.abon_total', { luna: formatLei(lunar), an: formatLei(lunar * 12) })}</b></div>}
      {lista.length ? (
        <ul className="card">{lista.map((u) => (
          <li key={u.id}>
            <button className="rand" onClick={() => setF({ id: u.id, name: u.name, price: String(u.fixed_fee) })}>
              <span className="cico">{iconAbon(u.name)}</span>
              <span className="info"><b>{u.name}</b><small>{t('util.abon_lunar')}</small></span>
              <span className="sum">{formatLei(total(0, 0, u.fixed_fee, u.vat_rate))}</span>
            </button>
          </li>))}</ul>
      ) : <Gol ic="🔁" titlu={t('gol.abonamente.t')} text={t('gol.abonamente.d')} buton={t('gol.abonamente.b')} onClick={() => setArata(true)} />}

      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('util.abon_edit') : t('util.abon_nou')} inchide={inchide}>
        <form onSubmit={salveaza}>
          <label>{t('util.abon_nume')}<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>{t('util.pret_lunar')}<input required inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
          <button>{t('util.salveaza')}</button>
          {f.id && <button type="button" className="danger" onClick={sterge}>{t('common.sterge')}</button>}
        </form>
      </Foaie>
    </>
  );
}
