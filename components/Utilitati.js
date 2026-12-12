'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi, num, lunaNume, fmtN, descarcaCSV } from '@/lib/format';
import Foaie from './Foaie';

// 4 secțiuni: Electricitate, Apă, Gaze (preț pe unitate) și Internet + TV (preț fix)
const SEC = { electricitate: { ic: '⚡', unit: 'kWh' }, apa: { ic: '💧', unit: 'm³' }, gaze: { ic: '🔥', unit: 'm³' }, internet_tv: { ic: '📡' } };
const total = (c, p, f, v) => Math.round((num(c) * num(p) + num(f)) * (1 + num(v) / 100) * 100) / 100;
const luna = (d) => new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d.slice(0, 7) + '-01T00:00:00Z'));
const pretTxt = (v) => Number(v).toFixed(2).replace('.', ',');

// prima factură a lunii pentru o utilitate cu preț fix
async function lunaFixa(hh, id, fee, vat = 0) {
  return supabase.from('utility_readings').upsert({
    utility_id: id, household_id: hh, period: azi().slice(0, 7) + '-01', consumption: null, unit_price: 0, fixed_fee: fee, vat_rate: vat, amount: total(0, 0, fee, vat),
  }, { onConflict: 'utility_id,period', ignoreDuplicates: true });
}

export default function Utilitati({ hh, user, utilities, readings, reminders, reload, setErr, sel, anunta }) {
  const deLa = utilities.find((x) => x.id === sel);
  const [sec, setSec] = useState(deLa && SEC[deLa.kind] ? deLa.kind : 'electricitate');
  return (
    <>
      <div className="sec-tabs">
        {Object.keys(SEC).map((k) => (
          <button key={k} className={sec === k ? 'on' : ''} onClick={() => setSec(k)}><span>{SEC[k].ic}</span>{t('util.sec.' + k)}</button>))}
      </div>
      <Sectiune key={sec} kind={sec} u={utilities.find((x) => x.kind === sec)} readings={readings} reminders={reminders} hh={hh} user={user} reload={reload} setErr={setErr} anunta={anunta} />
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
  const sec = u.kind;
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

  // raport pe utilitate (electricitate, apă, gaze)
  const [perR, setPerR] = useState('12');
  const acumR = azi().slice(0, 7);
  const dinLuna = perR === 'tot' ? '0000-00' : perR === 'an' ? acumR.slice(0, 4) + '-01'
    : new Date(Date.UTC(+acumR.slice(0, 4), +acumR.slice(5, 7) - Number(perR), 1)).toISOString().slice(0, 7);
  const rapRows = readings.filter((x) => x.period.slice(0, 7) >= dinLuna).sort((p, q) => p.period.localeCompare(q.period));
  const rapTotal = rapRows.reduce((s, x) => s + Number(x.amount), 0);
  const rapConsum = rapRows.reduce((s, x) => s + Number(x.consumption || 0), 0);
  function csvRaport() {
    const rows = [[t('util.rap_luna'), `${t('util.rap_consum_c')} (${u.unit})`, t('util.rap_pret_c'), t('util.rap_taxa_c'), t('util.rap_total_c'), t('util.rap_plata')]];
    rapRows.forEach((x) => rows.push([luna(x.period), x.consumption != null ? fmtN(x.consumption) : '', fmtN(x.unit_price), fmtN(x.fixed_fee), fmtN(x.amount), x.paid ? t('util.da') : t('util.nu')]));
    rows.push([t('util.rap_total'), fmtN(rapConsum), '', '', fmtN(rapTotal), '']);
    descarcaCSV(`raport-${sec}-${acumR}.csv`, rows);
  }
  function pdfRaport() {
    document.body.classList.add('print-raport');
    const gata = () => { document.body.classList.remove('print-raport'); window.removeEventListener('afterprint', gata); };
    window.addEventListener('afterprint', gata);
    window.print();
  }

  async function actualizeaza(e) {
    e.preventDefault();
    const p = metrat ? num(pret) : 0, f = metrat ? num(taxa) : num(pret);
    const r1 = await supabase.from('utilities').update({ unit_price: p, fixed_fee: f }).eq('id', u.id);
    if (r1.error) return setErr(errMsg(r1.error));
    await Promise.all(readings.filter((x) => !x.paid && !(x.note || '').startsWith('exp:')).map((x) =>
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
    const veche = readings.find((x) => x.period.slice(0, 7) === r.luna);
    const nouTotal = total(c, u.unit_price, u.fixed_fee, u.vat_rate);
    const { error } = await supabase.from('utility_readings').upsert({
      utility_id: u.id, household_id: hh, period: r.luna + '-01', meter_index: r.index !== '' ? num(r.index) : null,
      consumption: c, unit_price: u.unit_price, fixed_fee: u.fixed_fee, vat_rate: u.vat_rate, amount: total(c, u.unit_price, u.fixed_fee, u.vat_rate),
    }, { onConflict: 'utility_id,period' });
    if (error) return setErr(errMsg(error));
    if (veche && (veche.note || '').startsWith('exp:')) await supabase.from('expenses').update({ amount: nouTotal }).eq('id', veche.note.slice(4));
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
        <p><span className={`ic-a ic-${sec}`}>{SEC[sec].ic}</span> {t('util.sec.' + sec)}</p>
        <strong>{formatLei(ult ? ult.amount : estimare || 0)}</strong>
        {dif !== null && <span className={`chip ${dif > 0 ? 'up' : 'down'}`}>{dif > 0 ? '+' : ''}{dif}% {t('util.fata_de_prev')}</span>}
        <div className="pretpill">
          <span>{t('util.pret_curent', { pret: metrat ? `${pretTxt(u.unit_price)} lei/${u.unit}` : formatLei(u.fixed_fee) })}</span>
          <button className="mini" onClick={() => setFo('pret')}>{t('util.schimba')}</button>
        </div>
      </section>

      {metrat ? (
        <form id="calc" className="card calc" onSubmit={adaugaCitire}>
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

      {metrat && <button className="ghost wide" onClick={() => setFo('raport')}>{t('util.rap_btn', { nume: t('util.sec.' + sec) })}</button>}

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
              <span>{luna(x.period)}<br /><small>{x.consumption != null ? `${Number(x.consumption).toLocaleString('ro-RO')} ${u.unit}` : ''}{schimbat ? ` · ${t('util.pret_modificat')}` : ''}{(x.note || '').startsWith('exp:') ? ` · ${t('util.din_chelt')}` : ''}</small></span>
              <span className="sum">{formatLei(x.amount)}<br />
                <button className={x.paid ? 'ghost mini' : 'mini'} onClick={() => plateste(x)}>{x.paid ? t('util.platita') : t('util.marcheaza')}</button>{' '}
                <button className="ghost mini" onClick={() => { setR({ luna: x.period.slice(0, 7), index: x.meter_index != null ? String(x.meter_index) : '', consum: x.consumption != null ? String(x.consumption) : '' }); document.getElementById('calc')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{t('common.modifica')}</button>{' '}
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

      {metrat && (
        <div className="print-area">
          <h2>{t('util.rap_print', { nume: t('util.sec.' + sec), per: t('util.rap_p_' + perR) })}</h2>
          <p>{t('util.rap_total')}: {formatLei(rapTotal)} · {t('util.rap_consum')}: {rapConsum.toLocaleString('ro-RO')} {u.unit}</p>
          <table className="rap-t">
            <thead><tr><th>{t('util.rap_luna')}</th><th>{t('util.rap_consum_c')} ({u.unit})</th><th>{t('util.rap_pret_c')}</th><th>{t('util.rap_total_c')}</th><th>{t('util.rap_plata')}</th></tr></thead>
            <tbody>{rapRows.map((x) => (
              <tr key={x.id}><td>{luna(x.period)}</td><td>{x.consumption != null ? Number(x.consumption).toLocaleString('ro-RO') : ''}</td><td>{fmtN(x.unit_price)}</td><td>{fmtN(x.amount)}</td><td>{x.paid ? t('util.da') : t('util.nu')}</td></tr>))}
              <tr><th>{t('util.rap_total')}</th><th>{rapConsum.toLocaleString('ro-RO')}</th><th />
                <th>{fmtN(rapTotal)}</th><th /></tr></tbody>
          </table>
        </div>)}

      <Foaie deschis={fo === 'raport'} titlu={t('util.rap_titlu', { nume: t('util.sec.' + sec) })} inchide={() => setFo(null)}>
        <div className="chips">{['6', '12', 'an', 'tot'].map((k) => <button key={k} className={perR === k ? 'on' : ''} onClick={() => setPerR(k)}>{t('util.rap_p_' + k)}</button>)}</div>
        {rapRows.length ? (
          <>
            <div className="tiles">
              <div className="tile"><small>{t('util.rap_total')}</small><b>{formatLei(rapTotal)}</b></div>
              <div className="tile"><small>{t('util.rap_consum')}</small><b>{rapConsum.toLocaleString('ro-RO', { maximumFractionDigits: 1 })} {u.unit}</b></div>
              <div className="tile"><small>{t('util.rap_medie')}</small><b>{formatLei(rapTotal / rapRows.length)}</b></div>
              <div className="tile"><small>{t('util.rap_cost_u', { unit: u.unit })}</small><b>{rapConsum > 0 ? formatLei(rapTotal / rapConsum) : '—'}</b></div>
            </div>
            <ul className="card">{rapRows.map((x) => (
              <li key={x.id}><span>{luna(x.period)}<br /><small>{x.consumption != null ? `${Number(x.consumption).toLocaleString('ro-RO')} ${u.unit}` : ''}{x.paid ? ` · ${t('util.platita')}` : ''}</small></span><span className="sum">{formatLei(x.amount)}</span></li>))}</ul>
            <button onClick={csvRaport}>{t('util.rap_csv')}</button>
            <button className="ghost" onClick={pdfRaport}>{t('util.rap_pdf')}</button>
          </>
        ) : <p className="muted">{t('util.rap_gol')}</p>}
      </Foaie>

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
