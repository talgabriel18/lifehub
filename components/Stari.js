'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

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

// Confetti pentru momentele bune (ex. obiectiv atins)
export function Confetti() {
  const culori = ['#34E0B5', '#18A9E0', '#F5C86B', '#FF86A8', '#9B8CFF'];
  return createPortal(
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: culori[i % 5], animationDelay: `${(i % 11) * 0.08}s`, animationDuration: `${2.4 + (i % 5) * 0.3}s` }} />))}
    </div>,
    document.body
  );
}

// Ploaie de monede (la un venit nou)
export function Monede() {
  return createPortal(
    <div className="monede" aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => (
        <span key={i} style={{ left: `${(i * 43) % 96}%`, animationDelay: `${(i % 9) * 0.1}s`, animationDuration: `${2.2 + (i % 5) * 0.3}s` }}>💰</span>))}
    </div>,
    document.body
  );
}

// Efecte de sărbătoare, declanșate de oriunde: efect('confetti') sau efect('monede')
export const efect = (tip) => window.dispatchEvent(new CustomEvent('lh-efect', { detail: tip }));
export function Efecte() {
  const [e, setE] = useState(null);
  useEffect(() => {
    let id;
    const f = (ev) => { setE({ tip: ev.detail, k: Date.now() }); clearTimeout(id); id = setTimeout(() => setE(null), 3800); };
    window.addEventListener('lh-efect', f);
    return () => { window.removeEventListener('lh-efect', f); clearTimeout(id); };
  }, []);
  if (!e) return null;
  return e.tip === 'monede' ? <Monede key={e.k} /> : <Confetti key={e.k} />;
}
