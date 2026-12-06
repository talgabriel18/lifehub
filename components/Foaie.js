'use client';
import { useEffect } from 'react';

export default function Foaie({ deschis, titlu, inchide, children }) {
  useEffect(() => {
    if (!deschis) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e) => { if (e.key === 'Escape') inchide(); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc); };
  }, [deschis, inchide]);
  if (!deschis) return null;
  return (
    <div className="sheet" onClick={inchide}>
      <div className="panel" role="dialog" aria-modal="true" aria-label={titlu} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-h"><h2>{titlu}</h2><button className="x" onClick={inchide} aria-label="Închide">✕</button></div>
        {children}
      </div>
    </div>
  );
}
