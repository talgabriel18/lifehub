'use client';
import { useEffect, useRef, useState } from 'react';

export const FUNDALURI = ['aurora', 'stele', 'valuri', 'fara'];

// Cer înstelat desenat pe canvas: stele care strălucesc, pluteau încet și, din când în când, o stea căzătoare
export function pornesteStele(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0, h = 0, rid = 0, stele = [], meteor = null;
  const culoare = getComputedStyle(document.body).color || '#fff';
  const init = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stele = Array.from({ length: Math.round((w * h) / 8500) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.2 + 0.3, vy: Math.random() * 0.12 + 0.02, p: Math.random() * 6.28, v: 0.5 + Math.random() * 1.3 }));
  };
  const t0 = performance.now();
  const cadru = (ts) => {
    rid = requestAnimationFrame(cadru);
    if (document.hidden) return;
    const t = (ts - t0) / 1000;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = culoare;
    for (const s of stele) {
      s.y += s.vy;
      if (s.y > h + 2) { s.y = -2; s.x = Math.random() * w; }
      ctx.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(t * s.v + s.p));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    if (!meteor && Math.random() < 0.003) meteor = { x: Math.random() * w * 0.8 + w * 0.2, y: Math.random() * h * 0.3, vx: -5, vy: 2.6, viata: 1 };
    if (meteor) {
      ctx.strokeStyle = culoare; ctx.lineWidth = 1.4; ctx.globalAlpha = Math.max(meteor.viata, 0);
      ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(meteor.x - meteor.vx * 9, meteor.y - meteor.vy * 9); ctx.stroke();
      meteor.x += meteor.vx; meteor.y += meteor.vy; meteor.viata -= 0.018;
      if (meteor.viata <= 0) meteor = null;
    }
    ctx.globalAlpha = 1;
  };
  init();
  window.addEventListener('resize', init);
  rid = requestAnimationFrame(cadru);
  return () => { cancelAnimationFrame(rid); window.removeEventListener('resize', init); };
}

const VAL = 'M0 40 Q25 18 50 40 T100 40 T150 40 T200 40 V100 H0 Z';

export default function Fundal({ fortat }) {
  const [tip, setTip] = useState(fortat || 'aurora');
  const cv = useRef(null);
  useEffect(() => {
    if (fortat) return undefined;
    const citeste = () => setTip(localStorage.getItem('fundal') || 'aurora');
    citeste();
    window.addEventListener('lh-fundal', citeste);
    return () => window.removeEventListener('lh-fundal', citeste);
  }, [fortat]);
  useEffect(() => (tip === 'stele' && cv.current ? pornesteStele(cv.current) : undefined), [tip]);
  return (
    <div className={`fundal f-${tip}`} aria-hidden="true">
      {tip === 'aurora' && <><i className="bl b1" /><i className="bl b2" /><i className="bl b3" /></>}
      {tip === 'stele' && <canvas ref={cv} />}
      {tip === 'valuri' && [1, 2, 3].map((k) => (
        <svg key={k} className={`val v${k}`} viewBox="0 0 200 100" preserveAspectRatio="none"><path d={VAL} /></svg>))}
    </div>
  );
}
