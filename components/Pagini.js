'use client';
import { useState, Fragment } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, formatData, num, zile, azi } from '@/lib/format';
import Foaie from './Foaie';
import Gol, { efect } from './Stari';
import { Simulator } from './Analize';
import { iconCat, culoareCat, ghiceste } from '@/lib/ui';

const EMOJI = ['🎯', '🏖️', '🚗', '🏠', '💻', '📱', '🎓', '💍', '🛋️', '🎁', '🩺', '🌍'];

export function Obiective({ hh, user, goals, expenses = [], cats = [], reload, setErr, anunta }) {
  const gol = { id: null, name: '', emoji: '🎯', target: '', deadline: '' };
  const [f, setF] = useState(gol);
  const [arata, setArata] = useState(false);
  const [contrib, setContrib] = useState(null);
  const inchide = () => { setArata(false); setF(gol); };

  async function salveaza(e) {
    e.preventDefault();
    const row = { name: f.name.trim(), emoji: f.emoji, target: num(f.target), deadline: f.deadline || null };
    if (!(row.target > 0)) return setErr(t('ob.eroare_tinta'));
    const r = f.id ? await supabase.from('goals').update(row).eq('id', f.id) : await supabase.from('goals').insert({ ...row, household_id: hh, created_by: user.id });
    if (r.error) return setErr(errMsg(r.error));
    inchide(); reload(); if (anunta) anunta(t('toast.salvat'));
  }
  async function sterge() {
    if (!window.confirm(t('ob.confirma_sterge'))) return;
    await supabase.from('goals').delete().eq('id', f.id);
    inchide(); reload();
  }
  async function muta(semn) {
    const v = num(contrib.suma);
    if (!(v > 0)) return;
    const nou = Math.max(Number(contrib.goal.saved) + semn * v, 0);
    const { error } = await supabase.from('goals').update({ saved: nou }).eq('id', contrib.goal.id);
    if (error) return setErr(errMsg(error));
    const atins = Number(contrib.goal.saved) < Number(contrib.goal.target) && nou >= Number(contrib.goal.target);
    setContrib(null); reload(); if (anunta) anunta(t('toast.salvat'));
    if (atins) efect('confetti');
  }
  const edit = (g) => setF({ id: g.id, name: g.name, emoji: g.emoji, target: String(g.target), deadline: g.deadline || '' });

  return (
    <>
      <div className="bar-top"><h2>{t('ob.titlu')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      {goals.length ? goals.map((g) => {
        const p = Math.min(Number(g.saved) / Number(g.target), 1);
        const ramas = Math.max(Number(g.target) - Number(g.saved), 0);
        const z = g.deadline ? zile(g.deadline) : null;
        const luni = z != null && z > 0 ? Math.max(Math.ceil(z / 30), 1) : null;
        return (
          <div key={g.id} className="card goal">
            <div className="goal-h">
              <span className="cico">{g.emoji}</span>
              <span className="info"><b>{g.name}</b><small>{t('ob.strans', { a: formatLei(g.saved), b: formatLei(g.target) })}</small></span>
              <span className={`tag ${p >= 1 ? 'ok' : ''}`}>{Math.round(p * 100)}%</span>
            </div>
            <span className="prog"><i style={{ width: `${p * 100}%` }} /></span>
            <small>{ramas <= 0 ? t('ob.atins') : luni ? `${t('ob.mai_ai', { suma: formatLei(ramas) })} · ${t('ob.pe_luna', { suma: formatLei(ramas / luni), data: formatData(g.deadline) })}` : t('ob.mai_ai', { suma: formatLei(ramas) })}</small>
            <div className="goal-act">
              <button className="mini" onClick={() => setContrib({ goal: g, suma: '' })}>{t('ob.adauga_bani')}</button>
              <button className="ghost mini" onClick={() => edit(g)}>{t('common.modifica')}</button>
            </div>
          </div>);
      }) : <Gol ic="🏁" titlu={t('gol.obiective.t')} text={t('gol.obiective.d')} buton={t('gol.obiective.b')} onClick={() => setArata(true)} />}

      <h2>{t('sim.titlu')}</h2>
      <div className="card pad"><Simulator expenses={expenses} cats={cats} goals={goals} /></div>

      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('ob.editeaza') : t('ob.nou')} inchide={inchide}>
        <form onSubmit={salveaza}>
          <label>{t('ob.nume')}<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>{t('ob.tinta')}<input required inputMode="decimal" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} /></label>
          <label>{t('ob.termen')}<input type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></label>
          <label>{t('ob.emoji')}</label>
          <div className="chips wrap">{EMOJI.map((x) => <button type="button" key={x} className={f.emoji === x ? 'on' : ''} onClick={() => setF({ ...f, emoji: x })}>{x}</button>)}</div>
          <button>{t('ob.salveaza')}</button>
          {f.id && <button type="button" className="danger" onClick={sterge}>{t('common.sterge')}</button>}
        </form>
      </Foaie>
      <Foaie deschis={!!contrib} titlu={contrib ? `${contrib.goal.emoji} ${contrib.goal.name}` : ''} inchide={() => setContrib(null)}>
        {contrib && (
          <form onSubmit={(e) => { e.preventDefault(); muta(1); }}>
            <label>{t('ob.suma')}<input required inputMode="decimal" value={contrib.suma} onChange={(e) => setContrib({ ...contrib, suma: e.target.value })} /></label>
            <button>{t('ob.adauga_bani')}</button>
            <button type="button" className="ghost" onClick={() => muta(-1)}>{t('ob.retrage')}</button>
          </form>)}
      </Foaie>
    </>
  );
}

export function Recurente({ hh, user, members, cats, recurring, reload, setErr, anunta }) {
  const gol = { id: null, kind: 'expense', description: '', amount: '', category_id: '', day: '1', paid_by: user.id, active: true };
  const [f, setF] = useState(gol);
  const [arata, setArata] = useState(false);
  const inchide = () => { setArata(false); setF(gol); };
  const cat = (id) => cats.find((c) => c.id === id)?.name || t('exp.fara_cat');
  const venit = f.kind === 'income';
  const lunar = (k) => recurring.filter((r) => r.active && r.kind === k).reduce((s, r) => s + Number(r.amount), 0);

  async function salveaza(e) {
    e.preventDefault();
    const row = {
      kind: f.kind, description: f.description.trim(), amount: num(f.amount), category_id: f.category_id || null,
      day_of_month: Math.min(Math.max(Math.round(Number(f.day)) || 1, 1), 28), paid_by: venit ? null : f.paid_by, active: f.active,
    };
    const r = f.id ? await supabase.from('recurring').update(row).eq('id', f.id) : await supabase.from('recurring').insert({ ...row, household_id: hh, created_by: user.id });
    if (r.error) return setErr(errMsg(r.error));
    inchide(); reload(); if (anunta) anunta(t('toast.salvat'));
  }
  async function sterge() {
    const x = recurring.find((r) => r.id === f.id);
    await supabase.from('recurring').delete().eq('id', f.id); inchide(); reload();
    if (anunta && x) anunta(t('toast.sters'), async () => { await supabase.from('recurring').insert(x); reload(); });
  }
  async function comuta(r) { await supabase.from('recurring').update({ active: !r.active }).eq('id', r.id); reload(); }
  const edit = (r) => setF({ id: r.id, kind: r.kind, description: r.description, amount: String(r.amount), category_id: r.category_id || '', day: String(r.day_of_month), paid_by: r.paid_by || user.id, active: r.active });

  return (
    <>
      <div className="bar-top"><h2>{t('rec.titlu')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      <p className="muted">{t('rec.ajutor')}</p>
      {recurring.length > 0 && <div className="card ang"><small>{t('rec.sumar')}</small><b>{t('rec.sumar_val', { v: formatLei(lunar('income')), c: formatLei(lunar('expense')) })}</b></div>}
      {recurring.length ? (
        <ul className="card">{recurring.map((r) => (
          <li key={r.id} className="col rec" style={r.active ? null : { opacity: 0.6 }}>
            <button className="rand" onClick={() => edit(r)}>
              <span className="cico" style={{ background: culoareCat(cat(r.category_id)) + '24' }}>{iconCat(cat(r.category_id))}</span>
              <span className="info"><b>{r.description}</b><small>{t('rec.pe_luna', { zi: r.day_of_month })}</small></span>
              <span className={`sum ${r.kind === 'income' ? 'pos' : ''}`}>{r.kind === 'income' ? '+' : '−'}{formatLei(r.amount)}</span>
            </button>
            <div className="rec-act"><button className="ghost mini" onClick={() => edit(r)}>{t('common.modifica')}</button><button className={r.active ? 'ghost mini' : 'mini'} onClick={() => comuta(r)}>{r.active ? t('rec.activ') : t('rec.oprita')}</button></div>
          </li>))}</ul>
      ) : <Gol ic="🔁" titlu={t('gol.recurente.t')} text={t('gol.recurente.d')} buton={t('gol.recurente.b')} onClick={() => setArata(true)} />}

      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('rec.editeaza') : t('rec.nou')} inchide={inchide}>
        <form onSubmit={salveaza}>
          <div className="seg">{[['expense', 'rec.tip_chelt'], ['income', 'rec.tip_venit']].map(([k, l]) => (
            <button type="button" key={k} className={f.kind === k ? 'on' : ''} onClick={() => setF({ ...f, kind: k, category_id: '' })}>{t(l)}</button>))}</div>
          <label>{t('exp.descriere')}<input required value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
          <label>{t('exp.suma')}<input required inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
          <label>{t('exp.categorie')}
            <select value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}>
              <option value="">{t('exp.fara_cat')}</option>
              {cats.filter((c) => c.kind === (venit ? 'income' : 'expense')).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <label>{t('rec.ziua')}<input type="number" min="1" max="28" required value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} /></label>
          {!venit && members.length > 1 && (
            <label>{t('exp.platit_de')}
              <select value={f.paid_by} onChange={(e) => setF({ ...f, paid_by: e.target.value })}>{members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></label>)}
          <button>{t('tr.salveaza')}</button>
          {f.id && <button type="button" className="danger" onClick={sterge}>{t('common.sterge')}</button>}
        </form>
      </Foaie>
    </>
  );
}

const cheie = (d, desc, suma) => `${d}|${String(desc).toLowerCase()}|${Number(suma).toFixed(2)}`;

export function ImportCsv({ hh, user, cats, expenses, incomes, reload, setErr, anunta }) {
  const [rows, setRows] = useState(null);
  const [inv, setInv] = useState(false);
  const [ocupat, setOcupat] = useState(false);

  async function citeste(e) {
    const fisier = e.target.files[0];
    if (!fisier) return;
    try { setRows(parseCSV(await fisier.text())); } catch { setErr(t('errors.generica')); }
  }

  const det = rows ? detecteaza(rows) : null;
  const tx = rows ? rows.slice(det.start).map((r) => {
    const d = parseData(r[det.col.date]);
    if (!d) return null;
    let sum = null;
    if (det.col.debit >= 0 || det.col.credit >= 0) {
      const db = parseSuma(r[det.col.debit]), cr = parseSuma(r[det.col.credit]);
      if (db) sum = -Math.abs(db); else if (cr) sum = Math.abs(cr);
    } else sum = parseSuma(r[det.col.amount]);
    if (!sum) return null;
    if (inv) sum = -sum;
    const venit = sum > 0;
    const desc = ((r[det.col.desc] || '').trim() || t('imp.fara_desc')).slice(0, 120);
    const cat = cats.find((c) => c.name === ghiceste(desc, venit) && c.kind === (venit ? 'income' : 'expense'));
    return { date: d, desc, amount: Math.abs(sum), venit, category_id: cat?.id || null };
  }).filter(Boolean) : [];
  const existente = new Set([...expenses.map((x) => cheie(x.expense_date, x.description, x.amount)), ...incomes.map((x) => cheie(x.income_date, x.description, x.amount))]);
  const noi = tx.filter((x) => !existente.has(cheie(x.date, x.desc, x.amount)));

  async function importa() {
    setOcupat(true);
    try {
      const ch = noi.filter((x) => !x.venit).map((x) => ({ household_id: hh, category_id: x.category_id, description: x.desc, amount: x.amount, expense_date: x.date, paid_by: user.id, created_by: user.id }));
      const vn = noi.filter((x) => x.venit).map((x) => ({ household_id: hh, category_id: x.category_id, description: x.desc, amount: x.amount, income_date: x.date, created_by: user.id }));
      for (let i = 0; i < ch.length; i += 200) { const r = await supabase.from('expenses').insert(ch.slice(i, i + 200)); if (r.error) throw r.error; }
      for (let i = 0; i < vn.length; i += 200) { const r = await supabase.from('incomes').insert(vn.slice(i, i + 200)); if (r.error) throw r.error; }
      const n = noi.length;
      setRows(null); reload();
      if (anunta) anunta(t('imp.gata', { n }));
    } catch (er) { setErr(errMsg(er)); }
    setOcupat(false);
  }

  return (
    <>
      <h2 className="pagina-t">{t('imp.titlu')}</h2>
      <p className="muted">{t('imp.ajutor')}</p>
      <label>{t('imp.fisier')}<input type="file" accept=".csv,text/csv,text/plain" onChange={citeste} /></label>
      {rows && (
        <>
          <label className="chk"><input type="checkbox" checked={inv} onChange={(e) => setInv(e.target.checked)} />{t('imp.inverseaza')}</label>
          {tx.length ? (
            <>
              <div className="card ang">
                <small>{t('imp.gasite', { n: tx.length })}</small>
                <b>{t('imp.noi', { n: noi.length })}{tx.length - noi.length > 0 ? ` · ${t('imp.duplicate', { n: tx.length - noi.length })}` : ''}</b>
              </div>
              <h2>{t('imp.previzualizare')}</h2>
              <ul className="card">{noi.slice(0, 6).map((x, i) => {
                const nume = cats.find((c) => c.id === x.category_id)?.name || t('exp.fara_cat');
                return (
                  <li key={i}>
                    <span className="row"><span className="cico sm" style={{ background: culoareCat(nume) + '2E' }}>{iconCat(nume)}</span>
                      <span className="info"><b>{x.desc}</b><small>{nume} · {formatData(x.date)}</small></span></span>
                    <span className={`sum ${x.venit ? 'pos' : ''}`}>{x.venit ? '+' : '−'}{formatLei(x.amount)}</span>
                  </li>);
              })}</ul>
              <button className="wide" disabled={ocupat || !noi.length} onClick={importa}>{t('imp.importa', { n: noi.length })}</button>
            </>
          ) : <p className="err">{t('imp.nimic')}</p>}
        </>)}
    </>
  );
}

function Rand({ c, buget, cheltuit, hh, reload, setErr }) {
  const [nume, setNume] = useState(c.name);
  const [lim, setLim] = useState(buget ? String(buget.monthly_limit) : '');
  const exp = c.kind === 'expense';
  const raport = buget && Number(buget.monthly_limit) > 0 ? cheltuit / Number(buget.monthly_limit) : 0;

  async function redenumeste() {
    if (!nume.trim() || nume.trim() === c.name) return;
    const { error } = await supabase.from('categories').update({ name: nume.trim() }).eq('id', c.id);
    if (error) setErr(errMsg(error)); else reload();
  }
  async function salveazaLimita() {
    const v = num(lim);
    if (v > 0) {
      const { error } = await supabase.from('budgets').upsert({ household_id: hh, category_id: c.id, monthly_limit: v }, { onConflict: 'household_id,category_id' });
      if (error) return setErr(errMsg(error));
    } else if (buget) await supabase.from('budgets').delete().eq('id', buget.id);
    reload();
  }
  async function sterge() {
    if (!window.confirm(t('bug.sterge_conf'))) return;
    await supabase.from('categories').delete().eq('id', c.id); reload();
  }
  return (
    <li className="col">
      <span className="rowb">
        <input className="inline" value={nume} onChange={(e) => setNume(e.target.value)} onBlur={redenumeste} aria-label={t('exp.categorie')} />
        <button className="ghost mini" onClick={sterge}>{t('common.sterge')}</button>
      </span>
      {exp && <>
        <span className="rowb">
          <input className="inline lim" inputMode="decimal" value={lim} onChange={(e) => setLim(e.target.value)} onBlur={salveazaLimita} placeholder={t('bug.limita_ph')} aria-label={t('bug.limita')} />
          <small className="muted">{formatLei(cheltuit)} {t('bug.cheltuit')}</small>
        </span>
        {buget && <span className={`prog ${raport >= 1 ? 'bad' : raport >= 0.8 ? 'warn' : ''}`}><i style={{ width: `${Math.min(raport * 100, 100)}%` }} /></span>}
      </>}
    </li>
  );
}

export function Bugete({ hh, cats, expenses, budgets, reload, setErr }) {
  const [nume, setNume] = useState('');
  const [kind, setKind] = useState('expense');
  const acum = azi().slice(0, 7);
  const chelt = {};
  expenses.filter((e) => e.category_id && e.expense_date.slice(0, 7) === acum).forEach((e) => { chelt[e.category_id] = (chelt[e.category_id] || 0) + Number(e.amount); });

  async function adauga(e) {
    e.preventDefault();
    const { error } = await supabase.from('categories').insert({ household_id: hh, name: nume.trim(), kind });
    if (error) return setErr(errMsg(error));
    setNume(''); reload();
  }
  const rand = (c) => <Rand key={c.id} c={c} hh={hh} buget={budgets.find((b) => b.category_id === c.id)} cheltuit={chelt[c.id] || 0} reload={reload} setErr={setErr} />;

  return (
    <>
      <h2>{t('bug.titlu')}</h2>
      <p className="muted">{t('bug.ajutor')}</p>
      <ul className="card">{cats.filter((c) => c.kind === 'expense').map(rand)}</ul>
      <h2>{t('bug.categorii_venit')}</h2>
      <ul className="card">{cats.filter((c) => c.kind === 'income').map(rand)}</ul>
      <h2>{t('bug.categorie_noua')}</h2>
      <form onSubmit={adauga}>
        <label>{t('exp.categorie')}<input required value={nume} onChange={(e) => setNume(e.target.value)} /></label>
        <label>{t('util.tip_label')}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="expense">{t('bug.tip_chelt')}</option><option value="income">{t('bug.tip_venit')}</option></select></label>
        <button>{t('common.adauga')}</button>
      </form>
    </>
  );
}

export function Realizari({ lista }) {
  const n = lista.filter((x) => x.atins).length;
  return (
    <>
      <div className="bar-top"><h2>{t('rz.titlu')}</h2><span className="chip">{n}/{lista.length}</span></div>
      <p className="muted">{t('rz.ajutor')}</p>
      <div className="realiz">
        {lista.map((b) => (
          <div key={b.id} className={`card rz${b.atins ? ' on' : ''}`}>
            <span className="rz-ic">{b.ic}</span>
            <b>{t('rz.' + b.id + '_n')}</b>
            <small>{t('rz.' + b.id + '_d')}</small>
            {b.atins ? <span className="tag ok">{t('rz.deblocat')}</span>
              : b.progres ? <><span className="prog"><i style={{ width: `${(b.progres[0] / b.progres[1]) * 100}%` }} /></span><small>{b.progres[0]} / {b.progres[1]}</small></>
              : <span className="tag">{t('rz.blocat')}</span>}
          </div>))}
      </div>
    </>
  );
}

// Căutare în tot: cheltuieli, venituri, scadențe, acte și evenimente
export function Cauta({ expenses, incomes, bills, documents, events, cats, inchide, mergi }) {
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  const nume = (id) => cats.find((c) => c.id === id)?.name || '';
  const pot = (x) => String(x || '').toLowerCase().includes(s);
  const rez = s.length < 2 ? null : [
    ['cheltuieli', '🧾', expenses.filter((e) => pot(e.description) || pot(nume(e.category_id))).slice(0, 15).map((e) => ({ id: e.id, titlu: e.description, sub: `${nume(e.category_id)} · ${formatData(e.expense_date)}`, suma: `−${formatLei(e.amount)}`, tip: 'cheltuiala' }))],
    ['venituri', '💰', incomes.filter((e) => pot(e.description) || pot(nume(e.category_id))).slice(0, 10).map((e) => ({ id: e.id, titlu: e.description, sub: `${nume(e.category_id)} · ${formatData(e.income_date)}`, suma: `+${formatLei(e.amount)}`, tip: 'venit' }))],
    ['scadente', '📅', bills.filter((b) => pot(b.title)).slice(0, 10).map((b) => ({ id: b.id, titlu: b.title, sub: formatData(b.due_date), suma: b.amount != null ? formatLei(b.amount) : '', tip: 'scadenta' }))],
    ['documente', '📄', documents.filter((d) => pot(d.title) || pot(d.notes)).slice(0, 10).map((d) => ({ id: d.id, titlu: d.title, sub: d.expires_on ? formatData(d.expires_on) : '', suma: '', tip: 'document' }))],
    ['evenimente', '🗓️', events.filter((e) => pot(e.title) || pot(e.notes)).slice(0, 10).map((e) => ({ id: e.id, titlu: e.title, sub: formatData(e.starts_at.slice(0, 10)), suma: '', tip: 'eveniment' }))],
  ].filter(([, , l]) => l.length);
  return (
    <Foaie deschis titlu={t('cauta.titlu')} inchide={inchide}>
      <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('cauta.ph')} />
      {rez === null ? <p className="muted">{t('cauta.ajutor')}</p>
        : rez.length ? rez.map(([k, ic, lista]) => (
          <Fragment key={k}>
            <h2>{ic} {t('cauta.' + k)}</h2>
            <ul className="card">{lista.map((x) => (
              <li key={x.id}><button className="rand" onClick={() => mergi(x.tip)}>
                <span className="info"><b>{x.titlu}</b><small>{x.sub}</small></span><span className="sum">{x.suma}</span></button></li>))}</ul>
          </Fragment>))
          : <p className="muted">{t('cauta.nimic')}</p>}
    </Foaie>
  );
}

// Citire de extrase bancare în format CSV (separator ; , sau tab; sume cu virgulă sau punct; date ZZ.LL.AAAA sau AAAA-LL-ZZ).
function parseCSV(text) {
  const t = text.replace(/^\uFEFF/, '');
  const prima = t.split(/\r?\n/)[0] || '';
  const delim = [';', '\t', ','].map((d) => [d, prima.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], cell = '', q = false;
  const inchide = () => { row.push(cell); cell = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; inchide(); }
    else cell += c;
  }
  if (cell !== '' || row.length) inchide();
  return rows;
}

function parseSuma(v) {
  let s = String(v ?? '').trim();
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || s.startsWith('-') || s.startsWith('−') || s.endsWith('-');
  s = s.replace(/[^\d.,]/g, '');
  if (!s) return null;
  const pc = s.lastIndexOf('.'), vc = s.lastIndexOf(',');
  if (pc >= 0 && vc >= 0) s = pc > vc ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  else if (vc >= 0) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  else if (pc >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) && n !== 0 ? (neg ? -n : n) : null;
}

function parseData(v) {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

function detecteaza(rows) {
  const idx = rows.findIndex((r) => r.length > 2 && r.some((c) => /\b(data|date)\b/i.test(c)));
  if (idx < 0) {
    const n = rows[0]?.length || 0;
    return { start: 0, col: { date: 0, desc: Math.min(1, n - 1), amount: n - 1, debit: -1, credit: -1 } };
  }
  const h = rows[idx].map((c) => c.toLowerCase());
  const gaseste = (rx) => h.findIndex((c) => rx.test(c));
  const col = {
    date: gaseste(/(data|date)/),
    desc: gaseste(/(descriere|detalii|description|beneficiar|merchant|payee|referin|nume)/),
    amount: gaseste(/^(suma|sum|amount|valoare)/),
    debit: gaseste(/(debit|retragere|plati|plăți|withdraw)/),
    credit: gaseste(/(credit|depunere|incas|încas|deposit)/),
  };
  if (col.desc < 0) col.desc = h.findIndex((c, i) => i !== col.date && i !== col.amount && i !== col.debit && i !== col.credit);
  return { start: idx + 1, col };
}
