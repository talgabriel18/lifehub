'use client';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '@/lib/t';
import Foaie from './Foaie';

// Stare goală prietenoasă, cu buton de acțiune
export default function Gol({ ic, titlu, text, buton, onClick }) {
  return (
    <div className="gol">
      <span className="gol-ic">{ic}</span>
      <b>{titlu}</b>
      <p>{text}</p>
      {buton && <button onClick={onClick}>{buton}</button>}
    </div>
  );
}

// Schelet de încărcare (în loc de text „Se încarcă…")
export function Schelet() {
  return (
    <div aria-busy="true">
      <div className="sk" style={{ height: 200, borderRadius: 30 }} />
      <div className="sk" style={{ height: 70, marginTop: 16 }} />
      <div className="sk" style={{ height: 120, marginTop: 16 }} />
      <div className="sk" style={{ height: 220, marginTop: 16 }} />
    </div>
  );
}

// Ploaie de particule animată cu API-ul browserului (nu depinde de stilurile CSS, deci nu o oprește „Reduce Motion” din iPhone)
function Particule({ clasa, n, copil }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || document.documentElement.dataset.anim === 'oprite') return;
    const H = window.innerHeight;
    [...el.children].forEach((c, i) => {
      const dx = Math.sin(i * 12.9) * 50;
      c.animate(
        [{ transform: 'translate(0,-40px) rotate(0deg)', opacity: 1 }, { transform: `translate(${dx}px,${H + 80}px) rotate(${360 + (i % 5) * 140}deg)`, opacity: 1 }],
        { duration: 2300 + (i % 6) * 350, delay: (i % 11) * 90, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' }
      );
    });
  }, []);
  return createPortal(<div ref={ref} className={clasa} aria-hidden="true">{Array.from({ length: n }, (_, i) => copil(i))}</div>, document.body);
}
const CULORI_C = ['#34E0B5', '#18A9E0', '#F5C86B', '#FF86A8', '#9B8CFF'];
export const Confetti = () => <Particule clasa="confetti" n={46} copil={(i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CULORI_C[i % 5] }} />} />;
export const Monede = () => <Particule clasa="monede" n={24} copil={(i) => <span key={i} style={{ left: `${(i * 43) % 94}%` }}>💰</span>} />;

// Efecte de sărbătoare, declanșate de oriunde: efect('confetti') sau efect('monede')
export const efect = (tip) => window.dispatchEvent(new CustomEvent('lh-efect', { detail: tip }));
export function Efecte() {
  const [e, setE] = useState(null);
  useEffect(() => {
    let id;
    const f = (ev) => { setE({ tip: ev.detail, k: Date.now() }); clearTimeout(id); id = setTimeout(() => setE(null), 5800); };
    window.addEventListener('lh-efect', f);
    return () => { window.removeEventListener('lh-efect', f); clearTimeout(id); };
  }, []);
  if (!e) return null;
  return e.tip === 'monede' ? <Monede key={e.k} /> : <Confetti key={e.k} />;
}

export function ListaAlerte({ lista, deschide, faGata }) {
  return lista.map((a) => (
    <div key={a.id} className={`al ${a.ton}`}>
      <div><b>{a.titlu}</b><p>{a.text}</p></div>
      <div className="acts">
        {a.tab && <button className="mini" onClick={() => deschide(a)}>{t('memento.deschide')}</button>}
        {a.gata && <button className="ghost mini" onClick={() => faGata(a.gata)}>{t('memento.gata')}</button>}
      </div>
    </div>));
}

export function Notificari({ lista, inchide, deschide, faGata }) {
  return (
    <Foaie deschis titlu={t('alerte.titlu')} inchide={inchide}>
      {lista.length ? <ListaAlerte lista={lista} deschide={deschide} faGata={faGata} /> : <p className="muted">{t('alerte.nimic')}</p>}
    </Foaie>
  );
}

export class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { eroare: false }; }
  static getDerivedStateFromError() { return { eroare: true }; }
  componentDidCatch(e) { console.error(e); }
  render() {
    if (!this.state.eroare) return this.props.children;
    return (
      <div className="auth">
        <div className="brand big"><Logo /><h1>{t('app.nume')}</h1></div>
        <div className="card pad center">
          <h2>{t('eroare.titlu')}</h2>
          <p className="muted">{t('eroare.text')}</p>
          <button onClick={() => window.location.reload()}>{t('eroare.buton')}</button>
        </div>
      </div>
    );
  }
}

// Logo LifeHub365: o casă cu ceas (viața de zi cu zi, 365 de zile), pe fundal în culorile aplicației
export function Logo({ mare }) {
  const id = mare ? 'lgb' : 'lgs';
  return (
    <svg className={`logo-s${mare ? ' mare' : ''}`} viewBox="0 0 48 48" role="img" aria-label="LifeHub365">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1E3A8A" /><stop offset="1" style={{ stopColor: 'var(--a1)' }} /></linearGradient></defs>
      <rect width="48" height="48" rx="14" fill={`url(#${id})`} />
      <path d="M24 9.5 38.5 21.2V36a2.5 2.5 0 0 1-2.5 2.5H12A2.5 2.5 0 0 1 9.5 36V21.2Z" fill="#fff" />
      <circle cx="24" cy="27.5" r="6.2" fill="none" strokeWidth="2.4" style={{ stroke: 'var(--a2)' }} />
      <path d="M24 23.8v3.9l2.6 1.7" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: 'var(--a2)' }} />
      <path d="M4.5 33c4.5 7.5 13 11.5 21 10.5" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

// Ecranul de pornire: logo, nume și bară de încărcare
export function Splash() {
  return (
    <div className="splash">
      <Logo mare />
      <b className="splash-n">{t('app.nume')}</b>
      <div className="bara" role="progressbar" aria-label={t('splash.text')}><i /></div>
      <small>{t('splash.text')}</small>
    </div>
  );
}
