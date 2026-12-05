'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase, configurat } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, formatData, azi, addMonths } from '@/lib/format';
import Auth from './Auth';

const TABS = ['acasa', 'cheltuieli', 'scadente', 'gospodarie'];
const RECUR = { none: 'bills.nu', monthly: 'bills.lunar', quarterly: 'bills.trimestrial', yearly: 'bills.anual' };
const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export default function App() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!configurat) return <p className="center">Aplicația nu este configurată: lipsesc cheile Supabase.</p>;
  if (session === undefined) return <p className="center">{t('common.se_incarca')}</p>;
  if (!session) return <Auth />;
  return <Main user={session.user} />;
}

function Main({ user }) {
  const [tab, setTab] = useState('acasa');
  const [hh, setHh] = useState(null);
  const [members, setMembers] = useState([]);
  const [cats, setCats] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [bills, setBills] = useState([]);
  const [bal, setBal] = useState([]);
  const [err, setErr] = useState('');

  const load = useCallback(async (hid) => {
    const [c, e, b, m, bl] = await Promise.all([
      supabase.from('categories').select('*').eq('household_id', hid).eq('kind', 'expense').order('name'),
      supabase.from('expenses').select('*').eq('household_id', hid).order('expense_date', { ascending: false }).limit(200),
      supabase.from('bills').select('*').eq('household_id', hid).order('due_date'),
      supabase.from('household_members').select('user_id,role').eq('household_id', hid),
      supabase.rpc('household_balances', { hid }),
    ]);
    const ids = (m.data || []).map((x) => x.user_id);
    const p = await supabase.from('profiles').select('id,full_name').in('id', ids);
    const nume = Object.fromEntries((p.data || []).map((x) => [x.id, x.full_name]));
    setCats(c.data || []); setExpenses(e.data || []); setBills(b.data || []); setBal(bl.data || []);
    setMembers((m.data || []).map((x) => ({ ...x, name: nume[x.user_id] || '—' })));
  }, []);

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
    })();
  }, [user.id]);

  useEffect(() => { if (hh) load(hh); }, [hh, load]);
  const reload = () => load(hh);
  const p = { hh, user, members, cats, expenses, bills, bal, reload, setErr };

  return (
    <div className="shell">
      <header>
        <h1>{t('app.nume')}</h1>
        <button className="ghost" onClick={() => supabase.auth.signOut()}>{t('common.iesire')}</button>
      </header>
      {err && <p className="err" onClick={() => setErr('')}>{err}</p>}
      <main>
        {!hh ? <p className="muted">{t('common.se_incarca')}</p>
          : tab === 'acasa' ? <Home {...p} />
          : tab === 'cheltuieli' ? <Expenses {...p} />
          : tab === 'scadente' ? <Bills {...p} />
          : <Members {...p} />}
      </main>
      <nav>{TABS.map((k) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t('nav.' + k)}</button>)}</nav>
    </div>
  );
}

function Home({ expenses, bills }) {
  const start = azi().slice(0, 8) + '01';
  const total = expenses.filter((e) => e.expense_date >= start).reduce((s, e) => s + Number(e.amount), 0);
  const next = bills.filter((b) => !b.paid).slice(0, 5);
  return (
    <>
      <section className="hero"><p>{t('home.luna')}</p><strong>{formatLei(total)}</strong></section>
      <h2>{t('home.urmatoarele')}</h2>
      {next.length ? (
        <ul>{next.map((b) => (
          <li key={b.id}>
            <span>{b.title}<br /><small className={b.due_date < azi() ? 'late' : ''}>{formatData(b.due_date)}</small></span>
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
