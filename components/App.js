'use client';
import { useEffect, useLayoutEffect, useState, useCallback, useRef } from 'react';
import { supabase, configurat } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi, num } from '@/lib/format';
import { calculeazaAlerte, realizari } from '@/lib/analiza';
import Auth from './Auth';
import Acasa from './Acasa';
import Tranzactii, { Scadente } from './Tranzactii';
import Rapoarte from './Rapoarte';
import Utilitati from './Utilitati';
import Calendar from './Calendar';
import Documente from './Documente';
import { Obiective, Recurente, ImportCsv, Bugete, Realizari, Cauta } from './Pagini';
import Cont, { PoartaMfa } from './Cont';
import Onboarding from './Onboarding';
import Foaie from './Foaie';
import AdaugaRapid from './AdaugaRapid';
import { Schelet, Efecte, Notificari, Logo, Splash, efect } from './Stari';
import Fundal from './Fundal';

const TABS = ['acasa', 'bani', 'plus', 'utilitati', 'mai'];
const SUBS = ['cheltuieli', 'venituri', 'scadente'];
const ICONE = {
  acasa: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  bani: 'M3 7h15a3 3 0 013 3v8a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l11-4v4M16 14h2',
  utilitati: 'M13 2L4 14h7l-1 8 9-12h-7z',
  mai: 'M5 12h.01M12 12h.01M19 12h.01',
};
const OCHI = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z';
const OCHI_INCHIS = 'M3 3l18 18M10.6 6.1A9.6 9.6 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.8M6.5 6.6C3.8 8.4 2 12 2 12s4 7 10 7c1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 004.2 4.2';

export default function App() {
  const [session, setSession] = useState(undefined);
  const [aal, setAal] = useState(null);
  useEffect(() => {
    const dd = document.documentElement;
    dd.dataset.tema = localStorage.getItem('tema') || 'dark';
    const ac = localStorage.getItem('accent');
    if (ac && ac !== 'menta') dd.dataset.accent = ac;
    if (ac === 'custom') { dd.style.setProperty('--a1', localStorage.getItem('a1') || '#34E0B5'); dd.style.setProperty('--a2', localStorage.getItem('a2') || '#18A9E0'); }
    dd.dataset.anim = localStorage.getItem('anim') || (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduse' : 'complete');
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
  if (session === undefined) return <Splash />;
  if (!session) return <Auth />;
  if (aal === null) return <Splash />;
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
  const [goals, setGoals] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const rulat = useRef('');
  const fixate = useRef('');
  const mutate = useRef('');
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState('');
  const [incarcat, setIncarcat] = useState(false);
  const [onbGata, setOnbGata] = useState(false);
  const [notif, setNotif] = useState(false);
  const [cauta, setCauta] = useState(false);
  const tabRef = useRef('acasa');
  tabRef.current = tab;
  const [pagina, setPagina] = useState(null);
  const [plus, setPlus] = useState(false);
  const [rapid, setRapid] = useState(null);
  const [ascuns, setAscuns] = useState(false);
  const [toast, setToast] = useState(null);
  const ultima = useRef(0);
  const timer = useRef(null);

  const load = useCallback(async (hid) => {
    const q = (tabel, ord, asc = true, lim) => {
      let r = supabase.from(tabel).select('*').eq('household_id', hid);
      if (ord) r = r.order(ord, { ascending: asc });
      return lim ? r.limit(lim) : r;
    };
    const [c, e, inc, b, m, bl, ut, rd, rm, bg, ev, dc, gl, rc] = await Promise.all([

      q('categories', 'name'), q('expenses', 'expense_date', false, 1000), q('incomes', 'income_date', false, 1000), q('bills', 'due_date'),
      supabase.from('household_members').select('user_id,role').eq('household_id', hid),
      supabase.rpc('household_balances', { hid }),
      q('utilities', 'created_at'), q('utility_readings', 'period', false), q('reminders', 'day_of_month'),
      q('budgets'), q('events', 'starts_at'), q('documents', 'created_at', false), q('goals', 'created_at'), q('recurring', 'created_at'),
    ]);
    const ids = (m.data || []).map((x) => x.user_id);
    const p = await supabase.from('profiles').select('id,full_name').in('id', ids);
    const nume = Object.fromEntries((p.data || []).map((x) => [x.id, x.full_name]));
    setCats(c.data || []); setExpenses(e.data || []); setIncomes(inc.data || []); setBills(b.data || []); setBal(bl.data || []);
    setUtilities(ut.data || []); setReadings(rd.data || []); setReminders(rm.data || []);
    setBudgets(bg.data || []); setEvents(ev.data || []); setDocuments(dc.data || []); setGoals(gl.data || []); setRecurring(rc.data || []);
    setMembers((m.data || []).map((x) => ({ ...x, name: nume[x.user_id] || '—' })));
    ultima.current = Date.now();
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
    setAscuns(localStorage.getItem('ascuns') === '1');
  }, [user.id, loadHhs, loadProfil]);

  useEffect(() => { if (hh) load(hh); }, [hh, load]);
  // când te întorci în aplicație, reîncarcă datele (ex. dacă un membru a adăugat ceva)
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && hh && Date.now() - ultima.current > 30000) load(hh); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [hh, load]);

  const reload = () => load(hh);
  const schimba = (id) => { localStorage.setItem('hh', id); setSel(null); setIncarcat(false); setOnbGata(false); setHh(id); };
  const comuta = () => { const v = !ascuns; setAscuns(v); localStorage.setItem('ascuns', v ? '1' : '0'); };
  function anunta(text, undo) {
    clearTimeout(timer.current);
    setToast({ text, undo });
    timer.current = setTimeout(() => setToast(null), 5000);
  }

  // realizări noi: confetti și un mesaj când deblochezi una
  useEffect(() => {
    if (!incarcat || !hh) return;
    const ids = realizari({ expenses, incomes, bills, budgets, goals, utilities, members }).filter((x) => x.atins).map((x) => x.id);
    const k = 'realizari_' + hh;
    let vechi = null;
    try { vechi = JSON.parse(localStorage.getItem(k)); } catch (e) { /* prima rulare */ }
    localStorage.setItem(k, JSON.stringify(ids));
    if (Array.isArray(vechi)) {
      const noi = ids.filter((id) => !vechi.includes(id));
      if (noi.length) { efect('confetti'); anunta(t('rz.noua', { nume: noi.map((id) => t('rz.' + id + '_n')).join(', ') })); }
    }
  }, [incarcat, hh, expenses, incomes, bills, budgets, goals, utilities, members]);

  // glisează stânga/dreapta ca să treci între Acasă, Bani, Utilități și Mai mult
  useEffect(() => {
    const ORD = ['acasa', 'bani', 'utilitati', 'mai'];
    let x0 = 0, y0 = 0, ok = false;
    const start = (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; ok = !e.target.closest('.chips,.seg,.cal,.casa,.chart,.sec-tabs,.actrow,.heat,input,select,textarea,.sheet,.story'); };
    const end = (e) => {
      if (!ok || document.querySelector('.sheet,.story')) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) < 90 || Math.abs(dy) > 50) return;
      const i = ORD.indexOf(tabRef.current);
      const j = dx < 0 ? Math.min(i + 1, ORD.length - 1) : Math.max(i - 1, 0);
      if (i < 0 || j === i) return;
      setPagina(null); setTab(ORD[j]);
    };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchend', end, { passive: true });
    return () => { document.removeEventListener('touchstart', start); document.removeEventListener('touchend', end); };
  }, []);

  // secțiunile apar pe rând, pe măsură ce derulezi
  useLayoutEffect(() => {
    const main = document.querySelector('main');
    if (!main || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vizibil'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -5% 0px' });
    [...main.children].forEach((el, i) => { el.classList.add('rev'); el.style.transitionDelay = `${Math.min(i, 6) * 0.05}s`; io.observe(el); });
    return () => io.disconnect();
  }, [tab, pagina, sub, incarcat]);

  // utilitățile cu preț fix (Internet + TV, abonamente): factura lunii se adaugă singură
  useEffect(() => {
    if (!incarcat || !hh || fixate.current === hh) return;
    fixate.current = hh;
    const per = azi().slice(0, 7) + '-01';
    const lipsa = utilities.filter((u) => u.kind === 'internet_tv' && Number(u.fixed_fee) > 0 && !readings.some((r) => r.utility_id === u.id && r.period === per));
    if (!lipsa.length) return;
    (async () => {
      const { error } = await supabase.from('utility_readings').upsert(
        lipsa.map((u) => ({ utility_id: u.id, household_id: hh, period: per, consumption: null, unit_price: 0, fixed_fee: u.fixed_fee, vat_rate: u.vat_rate, amount: Math.round(Number(u.fixed_fee) * (1 + Number(u.vat_rate) / 100) * 100) / 100 })),
        { onConflict: 'utility_id,period', ignoreDuplicates: true });
      if (!error) load(hh);
    })();
  }, [incarcat, hh, utilities, readings]);

  // abonamentele nu mai sunt la Utilități: ce exista deja se mută la cheltuieli (categoria „Abonamente”), apoi utilitatea veche se șterge
  useEffect(() => {
    if (!incarcat || !hh || mutate.current === hh) return;
    mutate.current = hh;
    const vechi = utilities.filter((u) => !['electricitate', 'apa', 'gaze', 'internet_tv'].includes(u.kind));
    if (!vechi.length) return;
    (async () => {
      const CAT = { altele: 'Abonamente', telefonie: 'Utilități', salubritate: 'Utilități', intretinere: 'Locuință' };
      let facut = 0;
      for (const u of vechi) {
        const cat = cats.find((c) => c.kind === 'expense' && c.name === (CAT[u.kind] || 'Abonamente'));
        const rows = readings.filter((r) => r.utility_id === u.id && Number(r.amount) > 0)
          .map((r) => ({ household_id: hh, category_id: cat?.id || null, description: u.name, amount: r.amount, expense_date: r.period, paid_by: user.id, created_by: user.id }));
        if (rows.length) { const ins = await supabase.from('expenses').insert(rows); if (ins.error) continue; }
        const del = await supabase.from('utilities').delete().eq('id', u.id);
        if (!del.error) facut += 1;
      }
      if (facut) { await load(hh); anunta(t('toast.mutate')); }
    })();
  }, [incarcat, hh, utilities, readings, cats]);

  // adaugă automat tranzacțiile recurente ale lunii (o singură dată pe lună, chiar dacă deschid mai mulți membri)
  useEffect(() => {
    if (!incarcat || !hh || rulat.current === hh) return;
    rulat.current = hh;
    (async () => {
      const azi_ = azi();
      const luna1 = azi_.slice(0, 8) + '01';
      const ziua = Number(azi_.slice(8, 10));
      let creat = 0;
      for (const r of recurring.filter((x) => x.active && x.day_of_month <= ziua && (!x.last_run || x.last_run < luna1))) {
        const { data } = await supabase.from('recurring').update({ last_run: azi_ }).eq('id', r.id).or(`last_run.is.null,last_run.lt.${luna1}`).select('id');
        if (!data || !data.length) continue;
        const dt = `${azi_.slice(0, 8)}${String(r.day_of_month).padStart(2, '0')}`;
        const base = { household_id: hh, category_id: r.category_id, description: r.description, amount: r.amount, created_by: user.id };
        const res = r.kind === 'income'
          ? await supabase.from('incomes').insert({ ...base, income_date: dt })
          : await supabase.from('expenses').insert({ ...base, expense_date: dt, paid_by: r.paid_by || user.id });
        if (!res.error) creat += 1;
      }
      if (creat) { await load(hh); anunta(t('rec.adaugate', { n: creat })); }
    })();
  }, [incarcat, hh, recurring]);

  const toate = [...expenses, ...readings.filter((r) => !(r.note || '').startsWith('exp:')).map((r) => ({
    id: 'r' + r.id, expense_date: r.period, created_day: (r.created_at || '').slice(0, 10) || r.period, amount: r.amount, label: utilities.find((u) => u.id === r.utility_id)?.name,
  }))];
  const alerte = calculeazaAlerte({ reminders, utilities, bills, documents, events, budgets, cats, expenses, readings });
  async function faGata(id) { await supabase.from('reminders').update({ last_done: azi() }).eq('id', id); reload(); }
  function deschide(a) {
    if (a.tab === 'calendar' || a.tab === 'documente') { setTab('mai'); setPagina(a.tab); }
    else if (a.sub === 'bugete') { setTab('mai'); setPagina('bugete'); }
    else if (a.tab) { setTab(a.tab); if (a.sub) setSub(a.sub); if (a.sel) setSel(a.sel); }
    setNotif(false);
  }
  function mergi(tip) {
    setCauta(false);
    if (tip === 'cheltuiala') { setTab('bani'); setSub('cheltuieli'); }
    else if (tip === 'venit') { setTab('bani'); setSub('venituri'); }
    else if (tip === 'scadenta') { setTab('bani'); setSub('scadente'); }
    else if (tip === 'document') { setTab('mai'); setPagina('documente'); }
    else if (tip === 'eveniment') { setTab('mai'); setPagina('calendar'); }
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

  const numeGosp = hhs.find((h) => h.id === hh)?.name;
  function exporta() {
    const date = {
      generat: new Date().toISOString(), aplicatie: 'LifeHub365', gospodarie: numeGosp, categorii: cats, cheltuieli: expenses, venituri: incomes,
      scadente: bills, utilitati: utilities, citiri_utilitati: readings, mementouri: reminders, bugete: budgets, obiective: goals, recurente: recurring,
      evenimente: events, documente: documents.map(({ file_path, ...r }) => r),
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(date, null, 2)], { type: 'application/json' }));
    a.download = `lifehub365-export-${azi()}.json`;
    a.click();
  }

  const p = { hh, user, members, cats, expenses, bills, bal, utilities, readings, reminders, reload, setErr, anunta };
  const eProprietar = hhs.find((h) => h.id === hh)?.role === 'owner';
  const arataOnb = incarcat && !onbGata && hh && !localStorage.getItem('onb-' + hh)
    && !utilities.length && !expenses.length && !incomes.length && !readings.length;
  const numeMic = (profil.first_name || profil.full_name || '').split(' ')[0];
  const rt = rapid?.tip;
  const paginaJsx = pagina === 'calendar'
    ? <Calendar hh={hh} user={user} events={events} bills={bills} documents={documents} reminders={reminders} utilities={utilities} reload={reload} setErr={setErr} start={rt === 'eveniment'} />
    : pagina === 'documente' ? <Documente hh={hh} user={user} documents={documents} reload={reload} setErr={setErr} start={rt === 'document'} />
    : pagina === 'bugete' ? <Bugete hh={hh} cats={cats} expenses={expenses} budgets={budgets} reload={reload} setErr={setErr} />
    : pagina === 'realizari' ? <Realizari lista={realizari({ expenses, incomes, bills, budgets, goals, utilities, members })} />
    : pagina === 'obiective' ? <Obiective hh={hh} user={user} goals={goals} expenses={expenses} cats={cats} reload={reload} setErr={setErr} anunta={anunta} />
    : pagina === 'recurente' ? <Recurente hh={hh} user={user} members={members} cats={cats} recurring={recurring} reload={reload} setErr={setErr} anunta={anunta} />
    : pagina === 'import' ? <ImportCsv hh={hh} user={user} cats={cats} expenses={expenses} incomes={incomes} reload={reload} setErr={setErr} anunta={anunta} />
    : <Rapoarte expenses={expenses} incomes={incomes} readings={readings} utilities={utilities} cats={cats} bills={bills} budgets={budgets} goals={goals} />;

  return (
    <div className={`shell${ascuns ? ' privat' : ''}`}>
      <Fundal />
      <Efecte />
      <header className="top">
        <div className="brand"><Logo /><div className="tit"><h1>{t('app.nume')}</h1>{numeGosp && <small>{numeGosp}</small>}</div></div>
        <div className="hbtns">
          <button className="ib" onClick={() => setCauta(true)} aria-label={t('cauta.titlu')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.3-4.3" /></svg>
          </button>
          <button className="ib" onClick={comuta} aria-label={ascuns ? t('common.arata') : t('common.ascunde')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ascuns ? OCHI_INCHIS : OCHI} /></svg>
          </button>
          <button className={`ib${alerte.length ? ' suna' : ''}`} onClick={() => setNotif(true)} aria-label={t('alerte.titlu')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>
            {alerte.length > 0 && <span className="badge">{alerte.length > 9 ? '9+' : alerte.length}</span>}
          </button>
        </div>
      </header>
      {!incarcat && <div className="bara-sus" role="progressbar" aria-label={t('splash.text')}><i /></div>}
      {err && <p className="err" onClick={() => setErr('')}>{err}</p>}
      <main key={tab + (pagina || '')}>
        {!hh || !incarcat ? <Schelet />
          : tab === 'acasa' ? (
            <Acasa expenses={toate} expenseRaw={expenses} incomes={incomes} bills={bills} members={members} cats={cats} budgets={budgets}
              utilities={utilities} readings={readings} goals={goals} recurring={recurring} user={user} alerte={alerte.slice(0, 3)} toateAlertele={alerte.length}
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
              reloadProfil={loadProfil} reload={reload} setErr={setErr} deschidePagina={setPagina} exporta={exporta}>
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
      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button onClick={async () => { const u = toast.undo; setToast(null); await u(); }}>{t('toast.anuleaza')}</button>}
        </div>)}
      <Foaie deschis={plus} titlu={t('plus.titlu')} inchide={() => setPlus(false)}>
        <AdaugaRapid hh={hh} user={user} cats={cats} reload={reload} setErr={setErr} gata={() => setPlus(false)} />
        <div className="grila">
          {[['cheltuiala', '🧾'], ['venit', '💰'], ['scadenta', '📅'], ['citire', '⚡'], ['eveniment', '🗓️'], ['document', '📄']].map(([k, ic]) => (
            <button key={k} className="tile-q" onClick={() => rapidAdd(k)}><span>{ic}</span>{t('plus.' + k)}</button>))}
        </div>
      </Foaie>
      {cauta && <Cauta expenses={expenses} incomes={incomes} bills={bills} documents={documents} events={events} cats={cats} inchide={() => setCauta(false)} mergi={mergi} />}
      {notif && <Notificari lista={alerte} inchide={() => setNotif(false)} deschide={deschide} faGata={faGata} />}
      {arataOnb && <Onboarding hh={hh} user={user} nume={numeMic} hhNume={numeGosp} proprietar={eProprietar} reload={reload} gata={() => setOnbGata(true)} />}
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
