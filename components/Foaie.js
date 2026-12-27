'use client';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// Fereastră care urcă de jos. Se ancorează la zona vizibilă a ecranului (inclusiv când apare tastatura pe iPhone).
export default function Foaie({ deschis, titlu, inchide, children }) {
  const ref = useRef(null);
  const panou = useRef(null);
  const inchideRef = useRef(inchide);
  inchideRef.current = inchide;   // funcția „inchide” se schimbă la fiecare tastă; nu trebuie să repornească efectul de mai jos

  useEffect(() => {
    if (!deschis) return undefined;
    const vv = window.visualViewport;
    const sync = () => {
      const el = ref.current;
      if (!el || !vv) return;
      el.style.height = vv.height + 'px';
      el.style.transform = `translateY(${vv.offsetTop}px)`;
    };
    sync();
    const anterior = document.activeElement;
    if (panou.current) panou.current.focus({ preventScroll: true });   // doar la deschidere
    if (vv) { vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync); }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e) => { if (e.key === 'Escape') inchideRef.current(); };
    window.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = prev;
      if (anterior && anterior.focus) anterior.focus({ preventScroll: true });
      window.removeEventListener('keydown', esc);
      if (vv) { vv.removeEventListener('resize', sync); vv.removeEventListener('scroll', sync); }
    };
  }, [deschis]);

  if (!deschis) return null;
  return createPortal(
    <div className="sheet" ref={ref} onClick={() => inchideRef.current()}>
      <div className="panel f" ref={panou} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titlu} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-h"><h2>{titlu}</h2><button className="x" onClick={() => inchideRef.current()} aria-label="Închide">✕</button></div>
        <div className="panel-b">{children}</div>
      </div>
    </div>,
    document.body
  );
}
