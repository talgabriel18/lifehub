'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import Foaie from './Foaie';

export function PoartaMfa({ gata }) {
  const [cod, setCod] = useState('');
  const [err, setErr] = useState('');
  async function verifica(e) {
    e.preventDefault(); setErr('');
    const { data: l } = await supabase.auth.mfa.listFactors();
    const factor = (l?.totp || [])[0];
    if (!factor) return gata();
    const c = await supabase.auth.mfa.challenge({ factorId: factor.id });
    if (c.error) return setErr(t('errors.generica'));
    const v = await supabase.auth.mfa.verify({ factorId: factor.id, challengeId: c.data.id, code: cod.trim() });
    if (v.error) return setErr(t('cont.cod_gresit'));
    gata();
  }
  return (
    <div className="auth">
      <div className="brand big"><span className="logo">L</span><h1>{t('app.nume')}</h1></div>
      <form onSubmit={verifica}>
        <h2>{t('mfa.titlu')}</h2>
        <p className="muted">{t('mfa.text')}</p>
        <label>{t('cont.cod')}<input inputMode="numeric" autoComplete="one-time-code" required value={cod} onChange={(e) => setCod(e.target.value)} /></label>
        {err && <p className="err">{err}</p>}
        <button>{t('mfa.buton')}</button>
      </form>
      <button type="button" className="ghost" onClick={() => supabase.auth.signOut()}>{t('common.iesire')}</button>
    </div>
  );
}

function Profil({ user, profil, reload, reloadProfil, setErr }) {
  const parti = (profil.full_name || '').split(' ');
  const [p, setP] = useState(profil.first_name || parti[0] || '');
  const [n, setN] = useState(profil.last_name || parti.slice(1).join(' '));
  const [ok, setOk] = useState('');
  async function salveaza(e) {
    e.preventDefault(); setOk('');
    const { error } = await supabase.from('profiles').update({ first_name: p.trim(), last_name: n.trim(), full_name: `${p} ${n}`.trim() }).eq('id', user.id);
    if (error) return setErr(errMsg(error));
    reloadProfil(); reload(); setOk(t('cont.salvat'));
  }
  return (
    <form onSubmit={salveaza}>
      <label>{t('cont.prenume')}<input required value={p} onChange={(e) => setP(e.target.value)} autoComplete="given-name" /></label>
      <label>{t('cont.nume')}<input required value={n} onChange={(e) => setN(e.target.value)} autoComplete="family-name" /></label>
      {ok && <p className="muted">{ok}</p>}
      <button>{t('util.salveaza')}</button>
    </form>
  );
}

function Securitate({ user, setErr }) {
  const [email, setEmail] = useState('');
  const [pa, setPa] = useState('');
  const [pb, setPb] = useState('');
  const [info, setInfo] = useState('');

  async function schimbaEmail(e) {
    e.preventDefault(); setInfo('');
    const { error } = await supabase.auth.updateUser({ email: email.trim() });
    if (error) return setErr(t('errors.generica'));
    setEmail(''); setInfo(t('cont.email_trimis'));
  }
  async function schimbaParola(e) {
    e.preventDefault(); setInfo('');
    if (pa !== pb) return setErr(t('cont.parole_diferite'));
    const { error } = await supabase.auth.updateUser({ password: pa });
    if (error) return setErr(t('errors.parola_scurta'));
    setPa(''); setPb(''); setInfo(t('cont.parola_ok'));
  }
  return (
    <>
      {info && <p className="muted">{info}</p>}
      <form onSubmit={schimbaEmail}>
        <label>{t('cont.email_nou')}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={user.email} autoComplete="email" /></label>
        <button>{t('cont.schimba_email')}</button>
      </form>
      <form onSubmit={schimbaParola}>
        <label>{t('cont.parola_noua')}<input type="password" required minLength={6} value={pa} onChange={(e) => setPa(e.target.value)} autoComplete="new-password" /></label>
        <label>{t('cont.parola_repeta')}<input type="password" required minLength={6} value={pb} onChange={(e) => setPb(e.target.value)} autoComplete="new-password" /></label>
        <button>{t('cont.schimba_parola')}</button>
      </form>
      <DoiFA setErr={setErr} />
      <button className="ghost" onClick={() => supabase.auth.signOut({ scope: 'global' })}>{t('cont.iesire_toate')}</button>
    </>
  );
}

function DoiFA({ setErr }) {
  const [factor, setFactor] = useState(null);
  const [inrolare, setInrolare] = useState(null);
  const [cod, setCod] = useState('');

  const incarca = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setFactor((data?.totp || [])[0] || null);
  }, []);
  useEffect(() => { incarca(); }, [incarca]);

  async function porneste() {
    const { data: l } = await supabase.auth.mfa.listFactors();
    for (const f of l?.all || []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'LifeHub365' });
    if (error) return setErr(t('errors.generica'));
    setInrolare({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }
  async function confirma(e) {
    e.preventDefault();
    const c = await supabase.auth.mfa.challenge({ factorId: inrolare.id });
    if (c.error) return setErr(t('errors.generica'));
    const v = await supabase.auth.mfa.verify({ factorId: inrolare.id, challengeId: c.data.id, code: cod.trim() });
    if (v.error) return setErr(t('cont.cod_gresit'));
    setInrolare(null); setCod(''); incarca();
  }
  async function opreste() {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error) return setErr(t('errors.generica'));
    incarca();
  }

  return (
    <div className="card pad">
      <b>{t('cont.doi_fa')}</b>
      <p className="muted">{t('cont.doi_fa_desc')}</p>
      {factor ? (
        <><p className="pos"><b>{t('cont.activata')}</b></p><button className="ghost" onClick={opreste}>{t('cont.dezactiveaza')}</button></>
      ) : inrolare ? (
        <form onSubmit={confirma}>
          <p className="muted">{t('cont.scaneaza')}</p>
          <img src={inrolare.qr} alt="QR" className="qr" />
          <p className="link">{inrolare.secret}</p>
          <label>{t('cont.cod')}<input inputMode="numeric" required value={cod} onChange={(e) => setCod(e.target.value)} /></label>
          <button>{t('cont.confirma')}</button>
        </form>
      ) : <button onClick={porneste}>{t('cont.activeaza')}</button>}
    </div>
  );
}

function Gospodarii({ hhs, hh, schimba, reloadHhs, setErr }) {
  const activa = hhs.find((h) => h.id === hh);
  const [nume, setNume] = useState(activa?.name || '');
  const [nou, setNou] = useState('');
  useEffect(() => { setNume(activa?.name || ''); }, [activa?.name]);

  async function redenumeste(e) {
    e.preventDefault();
    const { error } = await supabase.from('households').update({ name: nume.trim() }).eq('id', hh);
    if (error) return setErr(errMsg(error));
    reloadHhs();
  }
  async function creeaza(e) {
    e.preventDefault();
    const { data, error } = await supabase.rpc('create_household', { p_name: nou });
    if (error) return setErr(errMsg(error));
    setNou(''); await reloadHhs(); schimba(data);
  }
  async function dupaIesire() {
    const rest = hhs.filter((h) => h.id !== hh);
    let urm = rest[0]?.id;
    if (!urm) {
      const r = await supabase.rpc('create_household', { p_name: '' });
      if (r.error) return setErr(errMsg(r.error));
      urm = r.data;
    }
    await reloadHhs(); schimba(urm);
  }
  async function sterge() {
    if (!window.confirm(t('cont.sterge_conf', { nume: activa.name }))) return;
    const { error } = await supabase.from('households').delete().eq('id', hh);
    if (error) return setErr(errMsg(error));
    dupaIesire();
  }
  async function paraseste() {
    if (!window.confirm(t('cont.paraseste_conf', { nume: activa.name }))) return;
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('household_members').delete().eq('household_id', hh).eq('user_id', u.user.id);
    if (error) return setErr(errMsg(error));
    dupaIesire();
  }
  return (
    <>
      <div className="chips wrap">
        {hhs.map((h) => <button key={h.id} className={h.id === hh ? 'on' : ''} onClick={() => schimba(h.id)}>{h.name}</button>)}
      </div>
      {activa?.role === 'owner' && (
        <form onSubmit={redenumeste}>
          <label>{t('cont.nume_gospodarie')}<input required value={nume} onChange={(e) => setNume(e.target.value)} /></label>
          <button>{t('cont.redenumeste')}</button>
        </form>)}
      <form onSubmit={creeaza}>
        <label>{t('cont.gospodarie_noua')}<input required value={nou} onChange={(e) => setNou(e.target.value)} /></label>
        <button className="ghost">{t('cont.creeaza')}</button>
      </form>
      {activa && (
        <div className="risc">
          <small>{t('cont.zona_risc')}</small>
          {activa.role === 'owner'
            ? <button type="button" className="danger" onClick={sterge}>{t('cont.sterge_gosp')}</button>
            : <button type="button" className="danger" onClick={paraseste}>{t('cont.paraseste')}</button>}
        </div>)}
    </>
  );
}

const ACCENTE = { menta: ['#34E0B5', '#18A9E0'], indigo: ['#9B8CFF', '#4F8DF7'], auriu: ['#F5C86B', '#F59E4B'], roz: ['#FF86A8', '#C77DFF'], ocean: ['#5BC8FF', '#3B82F6'] };

function Tema() {
  const [v, setV] = useState('dark');
  const [ac, setAc] = useState('menta');
  const [fd, setFd] = useState('aurora');
  useEffect(() => { setV(localStorage.getItem('tema') || 'dark'); setAc(localStorage.getItem('accent') || 'menta'); setFd(localStorage.getItem('fundal') || 'aurora'); }, []);
  function fundal(k) { setFd(k); localStorage.setItem('fundal', k); window.dispatchEvent(new Event('lh-fundal')); }
  function alege(x) { setV(x); localStorage.setItem('tema', x); document.documentElement.dataset.tema = x; }
  function accent(k) {
    setAc(k); localStorage.setItem('accent', k);
    if (k === 'menta') document.documentElement.removeAttribute('data-accent'); else document.documentElement.dataset.accent = k;
  }
  return (
    <>
      <div className="chips">{[['dark', 'tema_intunecat'], ['light', 'tema_luminos'], ['auto', 'tema_auto']].map(([k, l]) => (
        <button key={k} className={v === k ? 'on' : ''} onClick={() => alege(k)}>{t('cont.' + l)}</button>))}</div>
      <label>{t('cont.fundal')}</label>
      <div className="chips wrap">{['aurora', 'stele', 'valuri', 'fara'].map((k) => (
        <button key={k} className={fd === k ? 'on' : ''} onClick={() => fundal(k)}>{t('cont.fd_' + k)}</button>))}</div>
      <label>{t('cont.accent')}</label>
      <div className="swatches">{Object.entries(ACCENTE).map(([k, [x, y]]) => (
        <button key={k} className={`sw${ac === k ? ' on' : ''}`} style={{ background: `linear-gradient(135deg,${x},${y})` }} onClick={() => accent(k)} aria-label={t('cont.ac_' + k)} />))}</div>
    </>
  );
}

export default function Cont({ user, profil, hhs, hh, schimba, reloadHhs, reloadProfil, reload, setErr, deschidePagina, exporta, children }) {
  const [fo, setFo] = useState(null);
  const nume = (profil.full_name || '').trim() || user.email;
  const initiale = nume.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  const inchide = () => setFo(null);
  const rand = (ic, titlu, onClick) => (
    <button key={titlu} className="meniu-r" onClick={onClick}>
      <span className="cico">{ic}</span><span className="info"><b>{titlu}</b></span><span className="chev">›</span>
    </button>);
  return (
    <>
      <section className="cont-top">
        <span className="avatar">{initiale}</span>
        <div><b>{nume}</b><small>{user.email}</small></div>
      </section>
      <h2>{t('cont.grup_plan')}</h2>
      <div className="card meniu">{[['🗓️', 'calendar'], ['🏁', 'obiective'], ['🔁', 'recurente'], ['📄', 'documente'], ['🎯', 'bugete'], ['📊', 'rapoarte'], ['📥', 'import']].map(([ic, k]) => rand(ic, t('pag.' + k), () => deschidePagina(k)))}</div>
      <h2>{t('cont.grup_cont')}</h2>
      <div className="card meniu">
        {rand('👤', t('cont.profil'), () => setFo('profil'))}
        {rand('🏠', t('cont.gospodarii'), () => setFo('gosp'))}
        {rand('👥', t('cont.membri'), () => setFo('membri'))}
        {rand('🔒', t('cont.securitate'), () => setFo('sec'))}
        {rand('🎨', t('cont.tema'), () => setFo('tema'))}
        {rand('💾', t('cont.exporta'), exporta)}
        {rand('📜', t('cont.termeni'), () => setFo('termeni'))}
      </div>
      <button className="ghost wide" onClick={() => supabase.auth.signOut()}>{t('common.iesire')}</button>

      <Foaie deschis={fo === 'profil'} titlu={t('cont.profil')} inchide={inchide}>
        <Profil key={`${profil.first_name}|${profil.last_name}|${profil.full_name}`} user={user} profil={profil} reload={reload} reloadProfil={reloadProfil} setErr={setErr} />
      </Foaie>
      <Foaie deschis={fo === 'gosp'} titlu={t('cont.gospodarii')} inchide={inchide}>
        <Gospodarii hhs={hhs} hh={hh} schimba={(id) => { schimba(id); inchide(); }} reloadHhs={reloadHhs} setErr={setErr} />
      </Foaie>
      <Foaie deschis={fo === 'membri'} titlu={t('cont.membri')} inchide={inchide}>{children}</Foaie>
      <Foaie deschis={fo === 'sec'} titlu={t('cont.securitate')} inchide={inchide}><Securitate user={user} setErr={setErr} /></Foaie>
      <Foaie deschis={fo === 'tema'} titlu={t('cont.tema')} inchide={inchide}><Tema /></Foaie>
      <Foaie deschis={fo === 'termeni'} titlu={t('cont.termeni')} inchide={inchide}>
        {[1, 2, 3, 4].map((i) => <p key={i} className="muted">{t('cont.termeni_' + i)}</p>)}
      </Foaie>
    </>
  );
}
