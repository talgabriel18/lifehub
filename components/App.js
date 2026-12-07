'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase, configurat } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi } from '@/lib/format';
import { calculeazaAlerte } from '@/lib/alerte';
import Auth from './Auth';
import Acasa from './Acasa';
import Tranzactii from './Tranzactii';
import Scadente from './Scadente';
import Bugete from './Bugete';
import Rapoarte from './Rapoarte';
import Utilitati from './Utilitati';
import Calendar from './Calendar';
import Documente from './Documente';
import Cont, { PoartaMfa } from './Cont';
import Notificari from './Notificari';
import Onboarding from './Onboarding';
import Foaie from './Foaie';
import AdaugaRapid from './AdaugaRapid';

const TABS = ['acasa', 'bani', 'plus', 'utilitati', 'mai'];
const SUBS = ['cheltuieli', 'venituri', 'scadente'];
const ICONE = {
  acasa: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  bani: 'M3 7h15a3 3 0 013 3v8a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l11-4v4M16 14h2',
  utilitati: 'M13 2L4 14h7l-1 8 9-12h-7z',
  calendar: 'M5 4h14a1 1 0 011 1v15a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM4 9h16M8 2v4M16 2v4',
  documente: 'M6 2h8l5 5v13a1 1 0 01-1 1H6a1 1 0 01-1-1V3a1 1 0 011-1zM14 2v5h5M8 13h8M8 17h5',
  mai: 'M5 12h.01M12 12h.01M19 12h.01',
};
const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export default function App() {
  const [session, setSession] = useState(undefined);
  const [aal, setAal] = useState(null);
  useEffect(() => {
    const th = localStorage.getItem('tema');
    document.documentElement.dataset.tema = th || 'dark';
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

function Main({ user }) {
  const [tab, setTab] = useState('acasa');
  const [sub, setSub] = useState('cheltuieli');
  const [hh, setHh] = useState(null);
  const [hhs, setHhs] = useState([]);
  const [profil, setProfil] = useState({ first_name: '', last_name: '', full_name: '' });
  const [members, setMembers] = useState([]);
  const [cats, setCats] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [bills, setBills] = useState([]);
  const [bal, setBal] = useState([]);
  const [utilities, setUtilities] = useState([]);
  const [readings, setReadings] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [events, setEvents] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState('');
  const [incarcat, setIncarcat] = useState(false);
  const [onbGata, setOnbGata] = useState(false);
  const [notif, setNotif] = useState(false);
  const [pagina, setPagina] = useState(null);
  const [plus, setPlus] = useState(false);
  const [rapid, setRapid] = useState(null);

  const load = useCallback(async (hid) => {
    const q = (tabel, ord, asc = true, lim) => {
      let r = supabase.from(tabel).select('*').eq('household_id', hid);
      if (ord) r = r.order(ord, { ascending: asc });
      return lim ? r.limit(lim) : r;
    };
    const [c, e, inc, b, m, bl, ut, rd, rm, bg, ev, dc] = await Promise.all([
      q('categories', 'name'), q('expenses', 'expense_date', false, 1000), q('incomes', 'income_date', false, 1000), q('bills', 'due_date'),
      supabase.from('household_members').select('user_id,role').eq('household_id', hid),
      supabase.rpc('household_balances', { hid }),
      q('utilities', 'created_at'), q('utility_readings', 'period', false), q('reminders', 'day_of_month'),
      q('budgets'), q('events', 'starts_at'), q('documents', 'created_at', false),
    ]);
    const ids = (m.data || []).map((x) => x.user_id);
    const p = await supabase.from('profiles').select('id,full_name').in('id', ids);
    const nume = Object.fromEntries((p.data || []).map((x) => [x.id, x.full_name]));
    setCats(c.data || []); setExpenses(e.data || []); setIncomes(inc.data || []); setBills(b.data || []); setBal(bl.data || []);
    setUtilities(ut.data || []); setReadings(rd.data || []); setReminders(rm.data || []);
    setBudgets(bg.data || []); setEvents(ev.data || []); setDocuments(dc.data || []);
    setMembers((m.data || []).map((x) => ({ ...x, name: nume[x.user_id] || '—' })));
    setIncarcat(true);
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
  const schimba = (id) => { localStorage.setItem('hh', id); setSel(null); setIncarcat(false); setOnbGata(false); setHh(id); };

  const toate = [...expenses, ...readings.map((r) => ({
    id: 'r' + r.id, expense_date: r.period, amount: r.amount, label: utilities.find((u) => u.id === r.utility_id)?.name,
  }))];
  const alerte = calculeazaAlerte({ reminders, utilities, bills, documents, events, budgets, cats, expenses });
  async function faGata(id) { await supabase.from('reminders').update({ last_done: azi() }).eq('id', id); reload(); }
  function deschide(a) {
    if (a.tab === 'calendar' || a.tab === 'documente') { setTab('mai'); setPagina(a.tab); }
    else if (a.sub === 'bugete') { setTab('mai'); setPagina('bugete'); }
    else if (a.tab) { setTab(a.tab); if (a.sub) setSub(a.sub); if (a.sel) setSel(a.sel); }
    setNotif(false);
  }
  function rapidAdd(tip) {
    setPlus(false); setRapid({ tip });
    if (tip === 'cheltuiala') { setTab('bani'); setSub('cheltuieli'); }
    else if (tip === 'venit') { setTab('bani'); setSub('venituri'); }
    else if (tip === 'scadenta') { setTab('bani'); setSub('scadente'); }
    else if (tip === 'citire') { setTab('utilitati'); setSel(null); }
    else if (tip === 'eveniment') { setTab('mai'); setPagina('calendar'); }
    else if (tip === 'document') { setTab('mai'); setPagina('documente'); }
  }
  useEffect(() => {
    if (!rapid) return undefined;
    const id = setTimeout(() => setRapid(null), 500);
    return () => clearTimeout(id);
  }, [rapid]);

  const p = { hh, user, members, cats, expenses, bills, bal, utilities, readings, reminders, reload, setErr };
  const eProprietar = hhs.find((h) => h.id === hh)?.role === 'owner';
  const arataOnb = incarcat && !onbGata && hh && !localStorage.getItem('onb-' + hh)
    && !utilities.length && !expenses.length && !incomes.length && !readings.length;
  const numeMic = (profil.first_name || profil.full_name || '').split(' ')[0];

  const numeGosp = hhs.find((h) => h.id === hh)?.name;
  const rt = rapid?.tip;
  const paginaJsx = pagina === 'calendar'
    ? <Calendar hh={hh} user={user} events={events} bills={bills} documents={documents} reminders={reminders} utilities={utilities} reload={reload} setErr={setErr} start={rt === 'eveniment'} />
    : pagina === 'documente' ? <Documente hh={hh} user={user} documents={documents} reload={reload} setErr={setErr} start={rt === 'document'} />
    : pagina === 'bugete' ? <Bugete hh={hh} cats={cats} expenses={expenses} budgets={budgets} reload={reload} setErr={setErr} />
    : <Rapoarte expenses={expenses} incomes={incomes} readings={readings} utilities={utilities} cats={cats} />;

  return (
    <div className="shell">
      <header className="top">
        <div className="brand"><span className="logo">L</span><div className="tit"><h1>{t('app.nume')}</h1>{numeGosp && <small>{numeGosp}</small>}</div></div>
        <div className="hbtns">
          <button className="ib" onClick={() => setNotif(true)} aria-label={t('alerte.titlu')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>
            {alerte.length > 0 && <span className="badge">{alerte.length > 9 ? '9+' : alerte.length}</span>}
          </button>
        </div>
      </header>
      {err && <p className="err" onClick={() => setErr('')}>{err}</p>}
      <main key={tab + (pagina || '')}>
        {!hh ? <p className="muted">{t('common.se_incarca')}</p>
          : tab === 'acasa' ? (
            <Acasa expenses={toate} expenseRaw={expenses} incomes={incomes} bills={bills} members={members} cats={cats} budgets={budgets}
              utilities={utilities} readings={readings} user={user} alerte={alerte.slice(0, 3)} toateAlertele={alerte.length}
              deschide={deschide} faGata={faGata}
              slot={<AdaugaRapid hh={hh} user={user} cats={cats} reload={reload} setErr={setErr} />} />)
          : tab === 'bani' ? (<>
              <div className="seg">{SUBS.map((k) => <button key={k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{t('sub.' + k)}</button>)}</div>
              {sub === 'cheltuieli' && <Tranzactii kind="cheltuieli" items={expenses} start={rt === 'cheltuiala'} {...p} />}
              {sub === 'venituri' && <Tranzactii kind="venituri" items={incomes} start={rt === 'venit'} {...p} />}
              {sub === 'scadente' && <Scadente start={rt === 'scadenta'} {...p} />}
            </>)
          : tab === 'utilitati' ? <Utilitati {...p} sel={sel} setSel={setSel} />
          : pagina ? (<>
              <button className="ghost back" onClick={() => setPagina(null)}>‹ {t('nav.mai')}</button>
              {(pagina === 'calendar' || pagina === 'rapoarte') && <h2 className="pagina-t">{t('pag.' + pagina)}</h2>}
              {paginaJsx}
            </>)
          : (
            <Cont user={user} profil={profil} hhs={hhs} hh={hh} schimba={schimba} reloadHhs={loadHhs}
              reloadProfil={loadProfil} reload={reload} setErr={setErr} deschidePagina={setPagina}>
              <Members {...p} />
            </Cont>)}
      </main>
      <nav className="tabbar">
        {TABS.map((k) => (k === 'plus'
          ? <button key="plus" className="fab" onClick={() => setPlus(true)} aria-label={t('nav.plus')}>+</button>
          : (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); if (k === 'mai') setPagina(null); }} aria-label={t('nav.' + k)}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={k === 'mai' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round"><path d={ICONE[k]} /></svg>
              <span>{t('nav.' + k)}</span>
            </button>)))}
      </nav>
      <Foaie deschis={plus} titlu={t('plus.titlu')} inchide={() => setPlus(false)}>
        <AdaugaRapid hh={hh} user={user} cats={cats} reload={reload} setErr={setErr} gata={() => setPlus(false)} />
        <div className="grila">
          {[['cheltuiala', '🧾'], ['venit', '💰'], ['scadenta', '📅'], ['citire', '⚡'], ['eveniment', '🗓️'], ['document', '📄']].map(([k, ic]) => (
            <button key={k} className="tile-q" onClick={() => rapidAdd(k)}><span>{ic}</span>{t('plus.' + k)}</button>))}
        </div>
      </Foaie>
      {notif && <Notificari lista={alerte} inchide={() => setNotif(false)} deschide={deschide} faGata={faGata} />}
      {arataOnb && <Onboarding hh={hh} user={user} nume={numeMic} hhNume={hhs.find((h) => h.id === hh)?.name} proprietar={eProprietar} reload={reload} gata={() => setOnbGata(true)} />}
    </div>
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

  async function elimina(uid) {
    if (!window.confirm(t('members.elimina') + '?')) return;
    await supabase.from('household_members').delete().eq('household_id', hh).eq('user_id', uid);
    reload();
  }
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
      <ul className="card">{members.map((m) => {
        const s = sold(m.user_id);
        return (
          <li key={m.user_id}>
            <span>{m.name}<br /><small>{t(m.role === 'owner' ? 'members.proprietar' : 'members.membru')}</small>{me?.role === 'owner' && m.user_id !== user.id && <><br /><button className="ghost mini" onClick={() => elimina(m.user_id)}>{t('members.elimina')}</button></>}</span>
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
