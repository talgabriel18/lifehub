'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t } from '@/lib/t';
import { Logo } from './Stari';

function eroare(e) {
  const m = e.message || '';
  if (m.includes('Invalid login')) return t('errors.login');
  if (m.includes('already registered')) return t('errors.existent');
  if (m.includes('at least')) return t('errors.parola_scurta');
  if (m.includes('not confirmed')) return t('errors.neconfirmat');
  return t('errors.generica');
}

export default function Auth() {
  const [mod, setMod] = useState('login');
  const [f, setF] = useState({ prenume: '', nume: '', email: '', parola: '' });
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function trimite(e) {
    e.preventDefault(); setErr(''); setInfo('');
    if (mod === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.parola });
      if (error) setErr(eroare(error));
    } else {
      const { data, error } = await supabase.auth.signUp({ email: f.email, password: f.parola, options: { data: { full_name: `${f.prenume} ${f.nume}`.trim(), terms_accepted_at: new Date().toISOString() } } });
      if (error) setErr(eroare(error)); else if (!data.session) setInfo(t('auth.verifica_email'));
    }
  }

  return (
    <div className="auth">
      <div className="brand big"><Logo /><h1>{t('app.nume')}</h1></div>
      <form onSubmit={trimite}>
        {mod === 'register' && <><label>{t('auth.prenume')}<input required value={f.prenume} onChange={set('prenume')} autoComplete="given-name" /></label><label>{t('auth.nume')}<input required value={f.nume} onChange={set('nume')} autoComplete="family-name" /></label></>}
        <label>{t('auth.email')}<input type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></label>
        <label>{t('auth.parola')}<input type="password" required minLength={6} value={f.parola} onChange={set('parola')} autoComplete={mod === 'login' ? 'current-password' : 'new-password'} /></label>
        {mod === 'register' && <label className="chk"><input type="checkbox" required />{t('auth.acord')}</label>}
        {err && <p className="err">{err}</p>}
        {info && <p className="muted">{info}</p>}
        <button>{mod === 'login' ? t('auth.intrare') : t('auth.inregistrare')}</button>
      </form>
      <button type="button" className="ghost" onClick={() => setMod(mod === 'login' ? 'register' : 'login')}>
        {mod === 'login' ? t('auth.nu_ai_cont') : t('auth.ai_cont')}
      </button>
    </div>
  );
}
