'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase, configurat } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, formatData, azi, addMonths } from '@/lib/format';
import Auth from './Auth';
import Utilitati from './Utilitati';
import Rapoarte from './Rapoarte';
import Cont, { PoartaMfa } from './Cont';

const TABS = ['acasa', 'cheltuieli', 'utilitati', 'rapoarte', 'cont'];
const RECUR = { none: 'bills.nu', monthly: 'bills.lunar', quarterly: 'bills.trimestrial', yearly: 'bills.anual' };
const ICONE = {
  acasa: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  cheltuieli: 'M3 7h15a3 3 0 013 3v8a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l11-4v4M16 14h2',
  utilitati: 'M13 2L4 14h7l-1 8 9-12h-7z',
  rapoarte: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  cont: 'M20 21v-1a5 5 0 00-5-5H9a5 5 0 00-5 5v1M12 11a4 4 0 100-8 4 4 0 000 8z',
};
const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export default function App() {
  const [session, setSession] = useState(undefined);
  const [aal, setAal] = useState(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const uid = session?.user?.id;
  useEffect(() => {
    if (!uid) { setAal(null); return; }
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) =>
      setAal(data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2' ? 'mfa' : 'ok'));
  }, [uid]);
  if (!configurat) return <p className="center">Aplicația nu este configurată: lipsesc cheile Supabase.</p>;
  if (session === undefined) return <p className="center">{t('common.se_incarca')}</p>;
  if (!session) return <Auth />;
  if (aal === null) return <p className="center">{t('common.se_incarca')}</p>;
  if (aal === 'mfa') return <PoartaMfa gata={() => setAal('ok')} />;
  return <Main user={session.user} />;
}

function useCount(val) {
  const [x, setX] = useState(0);
  useEffect(() => {
    let raf, start;
    const pas = (ts) => {
      start = start || ts;
      const p = Math.min((ts - start) / 700, 1);
      setX(val * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [val]);
  return x;
}

function Mementouri({ lista, utilities, faGata, deschide }) {
  if (!lista.length) return null;
  const nume = (r) => utilities.find((u) => u.id === r.utility_id)?.name;
  return (
    <section className="memento">
      <h2>{t('memento.titlu')}</h2>
      {lista.map((r) => (
        <div key={r.id} className="mem">
          <div><b>{r.title || t('memento.tip_' + r.kind)}</b>{nume(r) ? <small> · {nume(r)}</small> : null}<p>{t('memento.intrebare_' + r.kind)}</p></div>
          <div className="acts">
            {r.utility_id && <button className="mini" onClick={() => deschide(r)}>{t('memento.deschide')}</button>}
            <button className="ghost mini" onClick={() => faGata(r.id)}>{t('memento.gata')}</button>
          </div>
        </div>))}
    </section>
  );
}

function Main({ user }) {
  const [tab, setTab] = useState('acasa');
  const [sub, setSub] = useState('cheltuieli');
  const [hh, setHh] = useState(null);
  const [hhs, setHhs] = useState([]);
  const [profil, setProfil] = useState({ first_name: '', last_name: '', full_name: '' });
  const [members, setMembers] = useState([]);
  const [cats, setCats] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [bills, setBills] = useState([]);
  const [bal, setBal] = useState([]);
  const [utilities, setUtilities] = useState([]);
  const [readings, setReadings] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async (hid) => {
    const [c, e, b, m, bl, ut, rd, rm] = await Promise.all([
      supabase.from('categories').select('*').eq('household_id', hid).eq('kind', 'expense').order('name'),
      supabase.from('expenses').select('*').eq('household_id', hid).order('expense_date', { ascending: false }).limit(500),
      supabase.from('bills').select('*').eq('household_id', hid).order('due_date'),
      supabase.from('household_members').select('user_id,role').eq('household_id', hid),
      supabase.rpc('household_balances', { hid }),
      supabase.from('utilities').select('*').eq('household_id', hid).order('created_at'),
      supabase.from('utility_readings').select('*').eq('household_id', hid).order('period', { ascending: false }),
      supabase.from('reminders').select('*').eq('household_id', hid).order('day_of_month'),
    ]);
    const ids = (m.data || []).map((x) => x.user_id);
    const p = await supabase.from('profiles').select('id,full_name').in('id', ids);
    const nume = Object.fromEntries((p.data || []).map((x) => [x.id, x.full_name]));
    setCats(c.data || []); setExpenses(e.data || []); setBills(b.data || []); setBal(bl.data || []);
    setUtilities(ut.data || []); setReadings(rd.data || []); setReminders(rm.data || []);
    setMembers((m.data || []).map((x) => ({ ...x, name: nume[x.user_id] || '—' })));
  }, []);

  const loadProfil = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('first_name,last_name,full_name').eq('id', user.id).single();
    if (data) setProfil(data);
  }, [user.id]);
  const loadHhs = useCallback(async () => {
    const { data } = await supabase.from('household_members').select('role, households(id,name)').eq('user_id', user.id);
    setHhs((data || []).filter((x) => x.households).map((x) => ({ id: x.households.id, name: x.households.name, role: x.role })));
  }, [user.id]);

  useEffect(() => {
    (async () => {
      const tok = new URLSearchParams(location.search).get('invita');
      if (tok) {
        const { data, error } = await supabase.rpc('accept_invite', { p_token: tok });
        history.replaceState(null, '', '/');
        if (error) setErr(errMsg(error)); else localStorage.setItem('hh', data);
      }
      const { data } = await supabase.from('household_members').select('household_id').eq('user_id', user.id);
      const ids = (data || []).map((r) => r.household_id);
      const saved = localStorage.getItem('hh');
      setHh(ids.includes(saved) ? saved : ids[0] || null);
      loadHhs(); loadProfil();
    })();
  }, [user.id, loadHhs, loadProfil]);

  useEffect(() => { if (hh) load(hh); }, [hh, load]);
  const reload = () => load(hh);
  const schimba = (id) => { localStorage.setItem('hh', id); setSel(null); setHh(id); };

  const toate = [...expenses, ...readings.map((r) => ({
    id: 'r' + r.id, expense_date: r.period, amount: r.amount, label: utilities.find((u) => u.id === r.utility_id)?.name,
  }))];
  const ziua = Number(azi().slice(8, 10));
  const luna1 = azi().slice(0, 8) + '01';
  const mementouri = reminders.filter((r) => r.active && r.day_of_month <= ziua && (!r.last_done || r.last_done < luna1));
  async function faGata(id) { await supabase.from('reminders').update({ last_done: azi() }).eq('id', id); reload(); }
  function deschide(r) { setSel(r.utility_id); setTab('utilitati'); }

  const p = { hh, user, members, cats, expenses, bills, bal, utilities, readings, reminders, reload, setErr };

  return (
    <div className="shell">
      <header>
        <div className="brand"><span className="logo">L</span><h1>{t('app.nume')}</h1></div>
      </header>
      {err && <p className="err" onClick={() => setErr('')}>{err}</p>}
      <main key={tab}>
        {!hh ? <p className="muted">{t('common.se_incarca')}</p>
          : tab === 'acasa' ? (<>
              <Mementouri lista={mementouri} utilities={utilities} faGata={faGata} deschide={deschide} />
              <Home {...p} expenses={toate} />
            </>)
          : tab === 'cheltuieli' ? (<>
              <div className="seg">{['cheltuieli', 'scadente'].map((k) => (
                <button key={k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{t('sub.' + k)}</button>))}</div>
              {sub === 'cheltuieli' ? <Expenses {...p} /> : <Bills {...p} />}
            </>)
          : tab === 'utilitati' ? <Utilitati {...p} sel={sel} setSel={setSel} />
          : tab === 'rapoarte' ? <Rapoarte expenses={expenses} readings={readings} utilities={utilities} cats={cats} />
          : (
            <Cont user={user} profil={profil} hhs={hhs} hh={hh} schimba={schimba} reloadHhs={loadHhs}
              reloadProfil={loadProfil} reload={reload} setErr={setErr}>
              <Members {...p} />
            </Cont>)}
      </main>
      <nav>
        {TABS.map((k) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} aria-label={t('nav.' + k)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONE[k]} /></svg>
            <span>{t('nav.' + k)}</span>
          </button>))}
      </nav>
    </div>
  );
}

const CULORI = ['#3DDC97', '#6C8CFF', '#FFB547', '#FF7A8A', '#A78BFA'];

function Home({ expenses, bills, members, cats, user }) {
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
  const afis = useCount(curent);
  const tilt = (e) => { const r = e.currentTarget.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - 0.5; const py = (e.clientY - r.top) / r.height - 0.5; e.currentTarget.style.transform = `perspective(900px) rotateY(${px * 8}deg) rotateX(${-py * 8}deg)`; };
  const reset = (e) => { e.currentTarget.style.transform = ''; };
  const eticheta = (k) => new Intl.DateTimeFormat('ro-RO', { month: 'short', timeZone: 'UTC' }).format(new Date(k + '-01T00:00:00Z')).replace('.', '');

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
  const urm = deplata.slice(0, 5);
  const zi = (d) => d.slice(8, 10);

  return (
    <>
      {nume && <p className="salut">{t('home.salut', { nume })}</p>}
      <section className="hero" onPointerMove={tilt} onPointerLeave={reset}>
        <p>{t('home.luna')}</p>
        <strong>{formatLei(afis)}</strong>
        {dif !== null && <span className={`chip ${dif > 0 ? 'up' : 'down'}`}>{dif > 0 ? '+' : ''}{dif}% {t('home.fata_de')}</span>}
        <div className="bars" aria-label={t('home.ultimele6')}>
          {serie.map((x, i) => (
            <div key={x.k} className="bar">
              <i className={i === 5 ? 'now' : ''} style={{ height: `${Math.max((x.v / max) * 100, 4)}%` }} />
              <span>{eticheta(x.k)}</span>
            </div>))}
        </div>
      </section>

      <div className="tiles">
        <div className="tile"><small>{t('home.neplatite')}</small><b>{deplata.length}</b><span>{formatLei(sumaDeplata)}</span></div>
        <div className="tile"><small>{t('home.luna_trecuta')}</small><b>{formatLei(trecut)}</b></div>
      </div>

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
            <span className="row"><span className={`datec ${b.due_date < azi() ? 'late' : ''}`}><b>{zi(b.due_date)}</b>{eticheta(b.due_date.slice(0, 7))}</span>{b.title}</span>
            <span className="sum">{b.amount != null ? formatLei(b.amount) : ''}</span>
          </li>))}</ul>
      ) : <p className="muted">{t('home.nicio')}</p>}
    </>
  );
}

function Expenses({ hh, user, members, cats, expenses, reload, setErr }) {
  const gol = { description: '', amount: '', category_id: '', expense_date: azi(), paid_by: user.id, split: false };
  const [f, setF] = useState(gol);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const cat = (id) => cats.find((c) => c.id === id)?.name || t('exp.fara_cat');

  async function adauga(e) {
    e.preventDefault();
    const { data, error } = await supabase.from('expenses').insert({
      household_id: hh, description: f.description, amount: num(f.amount), category_id: f.category_id || null,
      expense_date: f.expense_date, paid_by: f.paid_by, created_by: user.id,
    }).select('id').single();
    if (error) return setErr(errMsg(error));
    if (f.split) { const r = await supabase.rpc('split_expense_equally', { p_expense_id: data.id }); if (r.error) setErr(errMsg(r.error)); }
    setF({ ...gol, paid_by: f.paid_by, category_id: f.category_id }); reload();
  }
  async function sterge(id) { await supabase.from('expenses').delete().eq('id', id); reload(); }

  return (
    <>
      <form onSubmit={adauga}>
        <label>{t('exp.descriere')}<input required value={f.description} onChange={set('description')} /></label>
        <label>{t('exp.suma')}<input required inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
        <label>{t('exp.categorie')}
          <select value={f.category_id} onChange={set('category_id')}>
            <option value="">{t('exp.fara_cat')}</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        <label>{t('exp.data')}<input type="date" value={f.expense_date} onChange={set('expense_date')} /></label>
        {members.length > 1 && <>
          <label>{t('exp.platit_de')}
            <select value={f.paid_by} onChange={set('paid_by')}>{members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></label>
          <label className="chk"><input type="checkbox" checked={f.split} onChange={set('split')} />{t('exp.imparte')}</label></>}
        <button>{t('common.adauga')}</button>
      </form>
      {expenses.length ? (
        <ul>{expenses.map((x) => (
          <li key={x.id}>
            <span>{x.description}<br /><small>{cat(x.category_id)} · {formatData(x.expense_date)}{x.is_split ? ` · ${t('exp.impartit')}` : ''}</small></span>
            <span className="sum">{formatLei(x.amount)} <button className="ghost mini" onClick={() => sterge(x.id)}>{t('common.sterge')}</button></span>
          </li>))}</ul>
      ) : <p className="muted">{t('common.gol')}</p>}
    </>
  );
}

function Bills({ hh, user, bills, reload, setErr }) {
  const gol = { title: '', amount: '', due_date: azi(), recurrence: 'none' };
  const [f, setF] = useState(gol);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function adauga(e) {
    e.preventDefault();
    const { error } = await supabase.from('bills').insert({
      household_id: hh, title: f.title, amount: f.amount ? num(f.amount) : null, due_date: f.due_date, recurrence: f.recurrence, created_by: user.id,
    });
    if (error) return setErr(errMsg(error));
    setF(gol); reload();
  }
  async function plateste(b) {
    await supabase.from('bills').update({ paid: true, paid_at: new Date().toISOString() }).eq('id', b.id);
    if (b.recurrence !== 'none') {
      const n = { monthly: 1, quarterly: 3, yearly: 12 }[b.recurrence];
      await supabase.from('bills').insert({ household_id: hh, title: b.title, amount: b.amount, due_date: addMonths(b.due_date, n), recurrence: b.recurrence, created_by: user.id });
    }
    reload();
  }
  async function sterge(id) { await supabase.from('bills').delete().eq('id', id); reload(); }

  return (
    <>
      <form onSubmit={adauga}>
        <label>{t('bills.titlu')}<input required value={f.title} onChange={set('title')} /></label>
        <label>{t('bills.suma')}<input inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
        <label>{t('bills.scadenta')}<input type="date" required value={f.due_date} onChange={set('due_date')} /></label>
        <label>{t('bills.recurenta')}
          <select value={f.recurrence} onChange={set('recurrence')}>{Object.entries(RECUR).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></label>
        <button>{t('common.adauga')}</button>
      </form>
      {bills.length ? (
        <ul>{bills.map((b) => (
          <li key={b.id} style={b.paid ? { opacity: 0.5 } : null}>
            <span>{b.title}<br /><small className={!b.paid && b.due_date < azi() ? 'late' : ''}>{formatData(b.due_date)} · {t(RECUR[b.recurrence])}</small></span>
            <span className="sum">{b.amount != null ? formatLei(b.amount) : ''}{' '}
              {b.paid ? <small>{t('bills.platita')}</small> : <button className="mini" onClick={() => plateste(b)}>{t('bills.plateste')}</button>}{' '}
              <button className="ghost mini" onClick={() => sterge(b.id)}>{t('common.sterge')}</button></span>
          </li>))}</ul>
      ) : <p className="muted">{t('common.gol')}</p>}
    </>
  );
}

function Members({ hh, user, members, bal, reload, setErr }) {
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [to, setTo] = useState('');
  const [amt, setAmt] = useState('');
  const me = members.find((m) => m.user_id === user.id);
  const altii = members.filter((m) => m.user_id !== user.id);
  const sold = (id) => Number(bal.find((b) => b.user_id === id)?.balance || 0);

  async function invita(e) {
    e.preventDefault();
    const { data, error } = await supabase.from('household_invites').insert({ household_id: hh, email: email.trim(), created_by: user.id }).select('token').single();
    if (error) return setErr(errMsg(error));
    setLink(`${location.origin}/?invita=${data.token}`); setEmail('');
  }
  async function achita(e) {
    e.preventDefault();
    const { error } = await supabase.from('settlements').insert({ household_id: hh, from_user: user.id, to_user: to || altii[0]?.user_id, amount: num(amt) });
    if (error) return setErr(errMsg(error));
    setAmt(''); reload();
  }

  return (
    <>
      <h2>{t('members.titlu')}</h2>
      <ul>{members.map((m) => {
        const s = sold(m.user_id);
        return (
          <li key={m.user_id}>
            <span>{m.name}<br /><small>{t(m.role === 'owner' ? 'members.proprietar' : 'members.membru')}</small></span>
            <span className={`sum ${s > 0 ? 'pos' : s < 0 ? 'neg' : ''}`}>
              {Math.abs(s) < 0.005 ? t('members.la_zi') : `${t(s > 0 ? 'members.primeste' : 'members.datoreaza')} ${formatLei(Math.abs(s))}`}
            </span>
          </li>);
      })}</ul>

      {me?.role === 'owner' && (
        <>
          <h2>{t('members.invita')}</h2>
          <form onSubmit={invita}>
            <label>{t('members.email')}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button>{t('members.trimite')}</button>
          </form>
          {link && <><p className="muted">{t('members.link')}</p><p className="link">{link}</p></>}
        </>
      )}

      {altii.length > 0 && (
        <>
          <h2>{t('members.achita')}</h2>
          <form onSubmit={achita}>
            <label>{t('members.catre')}
              <select value={to || altii[0].user_id} onChange={(e) => setTo(e.target.value)}>{altii.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></label>
            <label>{t('members.suma')}<input required inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
            <button>{t('members.achitat')}</button>
          </form>
        </>
      )}
    </>
  );
}
