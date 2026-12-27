'use client';
import { useEffect, useRef, useState } from 'react';

export const FUNDALURI = ['aurora', 'stele', 'valuri', 'anotimp', 'monede', 'orasul', 'bursa', 'luminite', 'fara'];

// Rulează o animație pe canvas: „creeaza” întoarce { deseneaza(ctx, secunde, w, h, culoare) }
function ruleaza(canvas, creeaza) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const culoare = getComputedStyle(document.body).color || '#fff';
  let w = 0, h = 0, rid = 0, st = null;
  const init = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    st = creeaza(w, h);
  };
  const t0 = performance.now();
  const cadru = (ts) => {
    rid = requestAnimationFrame(cadru);
    if (document.hidden) return;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    st.deseneaza(ctx, (ts - t0) / 1000, w, h, culoare);
    ctx.globalAlpha = 1;
  };
  init();
  window.addEventListener('resize', init);
  rid = requestAnimationFrame(cadru);
  return () => { cancelAnimationFrame(rid); window.removeEventListener('resize', init); };
}
const a0 = (c) => (c.length === 7 ? c + '00' : 'rgba(0,0,0,0)');
const varCss = (n, def) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || def;

// Cer înstelat, cu stele care sclipesc și câte o stea căzătoare
const creeazaStele = (w, h) => {
  const stele = Array.from({ length: Math.round((w * h) / 8500) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.2 + 0.3, vy: Math.random() * 0.12 + 0.02, p: Math.random() * 6.28, v: 0.5 + Math.random() * 1.3 }));
  let meteor = null;
  return {
    deseneaza(ctx, t, w2, h2, culoare) {
      ctx.fillStyle = culoare;
      for (const s of stele) {
        s.y += s.vy;
        if (s.y > h2 + 2) { s.y = -2; s.x = Math.random() * w2; }
        ctx.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(t * s.v + s.p));
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      }
      if (!meteor && Math.random() < 0.003) meteor = { x: Math.random() * w2 * 0.8 + w2 * 0.2, y: Math.random() * h2 * 0.3, vx: -5, vy: 2.6, viata: 1 };
      if (meteor) {
        ctx.strokeStyle = culoare; ctx.lineWidth = 1.4; ctx.globalAlpha = Math.max(meteor.viata, 0);
        ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(meteor.x - meteor.vx * 9, meteor.y - meteor.vy * 9); ctx.stroke();
        meteor.x += meteor.vx; meteor.y += meteor.vy; meteor.viata -= 0.018;
        if (meteor.viata <= 0) meteor = null;
      }
    },
  };
};

// Monede de aur care se rotesc și plutesc în sus
const creeazaMonede = (w, h) => {
  const c = Array.from({ length: Math.max(10, Math.round((w * h) / 30000)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 9 + Math.random() * 14, vy: 0.12 + Math.random() * 0.25, ph: Math.random() * 6.28, v: 0.8 + Math.random() * 1.4, a: 0.2 + Math.random() * 0.22 }));
  return {
    deseneaza(ctx, t, w2, h2) {
      for (const o of c) {
        o.y -= o.vy;
        if (o.y < -30) { o.y = h2 + 30; o.x = Math.random() * w2; }
        ctx.save(); ctx.translate(o.x, o.y); ctx.scale(Math.abs(Math.cos(t * o.v + o.ph)) * 0.9 + 0.1, 1); ctx.globalAlpha = o.a;
        const g = ctx.createRadialGradient(-o.r * 0.3, -o.r * 0.3, o.r * 0.1, 0, 0, o.r);
        g.addColorStop(0, '#FFF3B0'); g.addColorStop(1, '#D9A826');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(120,80,0,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.68, 0, 6.283); ctx.stroke();
        ctx.restore();
      }
    },
  };
};

// Grafic de bursă care avansează încet, cu grilă fină
const creeazaBursa = (w, h) => {
  const c1 = varCss('--a1', '#34E0B5'), c2 = varCss('--a2', '#18A9E0');
  const PAS = 6;
  let v = h * 0.62, off = 0;
  const urm = () => { v += (Math.random() - 0.46) * 9; v = Math.min(Math.max(v, h * 0.4), h * 0.86); return v; };
  const pts = Array.from({ length: Math.ceil(w / PAS) + 4 }, urm);
  return {
    deseneaza(ctx, t, w2, h2, culoare) {
      off += 0.45;
      if (off >= PAS) { off -= PAS; pts.shift(); pts.push(urm()); }
      ctx.strokeStyle = culoare; ctx.globalAlpha = 0.06; ctx.lineWidth = 1;
      for (let x = -off % 60; x < w2; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h2); ctx.stroke(); }
      for (let y = 0; y < h2; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w2, y); ctx.stroke(); }
      const linie = (arr, f, deplasare) => { ctx.beginPath(); arr.forEach((p, i) => { const x = i * PAS - off, y = p * f + deplasare; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); };
      linie(pts, 1, 0); ctx.lineTo(pts.length * PAS, h2); ctx.lineTo(0, h2); ctx.closePath();
      const g = ctx.createLinearGradient(0, h2 * 0.35, 0, h2); g.addColorStop(0, c1); g.addColorStop(1, a0(c1));
      ctx.globalAlpha = 0.18; ctx.fillStyle = g; ctx.fill();
      linie(pts, 1, 0); ctx.globalAlpha = 0.75; ctx.strokeStyle = c1; ctx.lineWidth = 2; ctx.stroke();
      linie(pts, 0.82, h2 * 0.12); ctx.globalAlpha = 0.35; ctx.strokeStyle = c2; ctx.lineWidth = 1.5; ctx.stroke();
      const ult = pts[Math.ceil(w2 / PAS)] ?? pts[pts.length - 3], xe = Math.ceil(w2 / PAS) * PAS - off;
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 2)); ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(xe, ult, 4, 0, 6.283); ctx.fill();
    },
  };
};

// Luminițe calde care rătăcesc încet
const creeazaLuminite = (w, h) => {
  const f = Array.from({ length: Math.max(14, Math.round((w * h) / 20000)) }, () => ({ x: Math.random() * w, y: Math.random() * h, a: Math.random() * 6.28, v: 0.15 + Math.random() * 0.35, p: Math.random() * 6.28, r: 2 + Math.random() * 3 }));
  return {
    deseneaza(ctx, t, w2, h2) {
      for (const o of f) {
        o.a += (Math.random() - 0.5) * 0.08; o.x += Math.cos(o.a) * o.v; o.y += Math.sin(o.a) * o.v * 0.7;
        if (o.x < -20) o.x = w2 + 20; if (o.x > w2 + 20) o.x = -20; if (o.y < -20) o.y = h2 + 20; if (o.y > h2 + 20) o.y = -20;
        const al = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.1 + o.p));
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r * 5);
        g.addColorStop(0, `rgba(255,226,140,${al * 0.9})`); g.addColorStop(1, 'rgba(255,226,140,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 5, 0, 6.283); ctx.fill();
      }
    },
  };
};

// Particule după anotimp: fulgi iarna, petale primăvara, licăriri vara, frunze toamna
const creeazaAnotimp = (w, h) => {
  const luna = new Date().getMonth();
  const tip = luna === 11 || luna <= 1 ? 'iarna' : luna <= 4 ? 'primavara' : luna <= 7 ? 'vara' : 'toamna';
  const deschis = document.documentElement.dataset.tema === 'light';
  const PAL = { primavara: ['#FBCFE8', '#F9A8D4', '#FDE68A'], toamna: ['#F97316', '#DC2626', '#EAB308', '#B45309'], iarna: [deschis ? '#7DD3FC' : '#FFFFFF'], vara: ['#FDE68A', '#FCD34D', '#FFFFFF'] }[tip];
  const n = tip === 'iarna' ? Math.round((w * h) / 6000) : tip === 'vara' ? Math.round((w * h) / 18000) : Math.round((w * h) / 26000);
  const rotund = tip === 'iarna' || tip === 'vara';
  const p = Array.from({ length: n }, () => ({
    x: Math.random() * w, y: Math.random() * h, r: tip === 'iarna' ? 1 + Math.random() * 2.4 : tip === 'vara' ? 1.5 + Math.random() * 2.5 : 4 + Math.random() * 5,
    vy: tip === 'vara' ? -(0.1 + Math.random() * 0.25) : 0.25 + Math.random() * 0.7, ph: Math.random() * 6.28, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.04, c: PAL[Math.floor(Math.random() * PAL.length)],
  }));
  return {
    deseneaza(ctx, t, w2, h2) {
      if (tip === 'vara') {
        const g = ctx.createRadialGradient(w2 * 0.9, 0, 0, w2 * 0.9, 0, h2 * 0.6);
        g.addColorStop(0, 'rgba(253,224,71,.16)'); g.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w2, h2);
      }
      for (const o of p) {
        o.y += o.vy; o.x += Math.sin(t * 0.8 + o.ph) * 0.5; o.rot += o.vr;
        if (o.vy > 0 && o.y > h2 + 12) { o.y = -12; o.x = Math.random() * w2; }
        if (o.vy < 0 && o.y < -12) { o.y = h2 + 12; o.x = Math.random() * w2; }
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot); ctx.fillStyle = o.c; ctx.globalAlpha = tip === 'iarna' ? 0.8 : tip === 'vara' ? 0.5 : 0.65;
        ctx.beginPath();
        if (rotund) ctx.arc(0, 0, o.r, 0, 6.283); else ctx.ellipse(0, 0, o.r, o.r * 0.55, 0, 0, 6.283);
        ctx.fill(); ctx.restore();
      }
    },
  };
};

export const pornesteStele = (c) => ruleaza(c, creeazaStele);
export const pornesteMonede = (c) => ruleaza(c, creeazaMonede);
export const pornesteBursa = (c) => ruleaza(c, creeazaBursa);
export const pornesteLuminite = (c) => ruleaza(c, creeazaLuminite);
export const pornesteAnotimp = (c) => ruleaza(c, creeazaAnotimp);
const CANVAS = { stele: pornesteStele, monede: pornesteMonede, bursa: pornesteBursa, luminite: pornesteLuminite, anotimp: pornesteAnotimp };

const VAL = 'M0 40 Q25 18 50 40 T100 40 T150 40 T200 40 V100 H0 Z';

// Orașul: siluete de clădiri cu ferestre care se aprind și se sting (generate o singură dată, mereu la fel)
const ORAS = (() => {
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const cl = [], fer = [];
  let x = 0;
  while (x < 200) {
    const w = 7 + r() * 8, h = 18 + r() * 62;
    cl.push({ x, w, h });
    const cols = Math.max(1, Math.floor(w / 3.2)), rows = Math.floor(h / 5);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (r() > 0.45) fer.push({ x: x + 1.2 + i * 3.1, y: 100 - h + 2 + j * 5, d: (r() * 7).toFixed(1) });
    x += w + 0.6;
  }
  return { cl, fer };
})();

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
  useEffect(() => (CANVAS[tip] && cv.current ? CANVAS[tip](cv.current) : undefined), [tip]);
  return (
    <div className={`fundal f-${tip}`} aria-hidden="true">
      {tip === 'aurora' && <><i className="bl b1" /><i className="bl b2" /><i className="bl b3" /></>}
      {CANVAS[tip] && <canvas ref={cv} />}
      {tip === 'valuri' && [1, 2, 3].map((k) => (
        <svg key={k} className={`val v${k}`} viewBox="0 0 200 100" preserveAspectRatio="none"><path d={VAL} /></svg>))}
      {tip === 'orasul' && (
        <svg className="oras" viewBox="0 0 200 100" preserveAspectRatio="xMidYMax slice">
          {ORAS.cl.map((b, i) => <rect key={i} className="cl" x={b.x} y={100 - b.h} width={b.w} height={b.h} />)}
          {ORAS.fer.map((f, i) => <rect key={'f' + i} className="fer" x={f.x} y={f.y} width="1.3" height="1.9" style={{ animationDelay: `${f.d}s` }} />)}
        </svg>)}
    </div>
  );
}
