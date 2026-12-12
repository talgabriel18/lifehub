'use client';
import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/t';
import { formatLei } from '@/lib/format';
import { CULORI_UTIL } from '@/lib/ui';

// Ora din București: decide ziua / zorii / noaptea și anotimpul (iarna ninge)
function momentul() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Bucharest' }).format(new Date())) % 24;
  const luna = new Date().getMonth();
  return { h, noapte: h >= 21 || h < 6, zori: (h >= 6 && h < 8) || (h >= 18 && h < 21), iarna: luna === 11 || luna <= 1 };
}
const CER = {
  zi: 'linear-gradient(180deg,#3B82F6,#93C5FD 70%,#DBEAFE)',
  zori: 'linear-gradient(180deg,#312E81,#C2410C 75%,#FDBA74)',
  noapte: 'linear-gradient(180deg,#020617,#0F172A 70%,#1E293B)',
};

export default function Casa3D({ valori }) {
  const ref = useRef(null);
  const [ok, setOk] = useState(true);
  const cheie = JSON.stringify(valori);
  const [aFostVizibil, setAFostVizibil] = useState(false);
  const vis = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { vis.current = true; setAFostVizibil(true); return undefined; }
    const io = new IntersectionObserver(([en]) => { vis.current = en.isIntersecting; if (en.isIntersecting) setAFostVizibil(true); }, { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!aFostVizibil) return undefined;
    let oprit = false, curata = () => {};
    (async () => {
      try {
        const THREE = await import('three');
        const el = ref.current;
        if (oprit || !el) return;
        const items = JSON.parse(cheie);
        const mom = momentul();
        const w = el.clientWidth || 320, h = 230;
        el.style.background = mom.noapte ? CER.noapte : mom.zori ? CER.zori : CER.zi;
        el.style.borderRadius = '20px';
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        renderer.domElement.style.touchAction = 'pan-y';
        el.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
        cam.position.set(0, 4.4, 9.2); cam.lookAt(0, 1, 0);
        scene.add(new THREE.AmbientLight(0xffffff, mom.noapte ? 0.42 : 0.78));
        const lumina_ = new THREE.DirectionalLight(mom.noapte ? 0x8fb4ff : mom.zori ? 0xffc27a : 0xffffff, mom.noapte ? 0.7 : 1.1);
        lumina_.position.set(4, 8, 5); scene.add(lumina_);

        // soarele sau luna, pe un arc după ora de acum
        const ora = mom.noapte ? (mom.h >= 21 ? mom.h - 21 : mom.h + 3) / 9 : Math.min(Math.max((mom.h - 6) / 15, 0), 1);
        const astru = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 24), new THREE.MeshBasicMaterial({ color: mom.noapte ? 0xe5e7eb : 0xfde68a }));
        astru.position.set(-5 + ora * 10, 2.0 + Math.sin(ora * Math.PI) * 2.6, -4);
        scene.add(astru);
        if (mom.noapte) {
          const n = 90, pos = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 16; pos[i * 3 + 1] = 1 + Math.random() * 6; pos[i * 3 + 2] = -6 - Math.random() * 4; }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.9 })));
        }

        const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
        const grup = new THREE.Group(); scene.add(grup);
        const baza = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.35, 48), mat(0x1c3558)); baza.position.y = -0.2; grup.add(baza);
        const iarba = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.06, 48), mat(mom.iarna ? 0xe2e8f0 : 0x2f7d5b)); iarba.position.y = -0.01; grup.add(iarba);
        const corp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.8), mat(0xf4f7fb)); corp.position.y = 0.75; grup.add(corp);
        const gAc = new THREE.ConeGeometry(1.77, 1.1, 4); gAc.rotateY(Math.PI / 4); gAc.scale(1, 1, 0.8);
        const acoperis = new THREE.Mesh(gAc, mat(mom.iarna ? 0xe5e7eb : 0x16406b)); acoperis.position.y = 2.05; grup.add(acoperis);
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.28), mat(0x7f1d1d)); horn.position.set(0.55, 2.3, -0.3); grup.add(horn);
        const lumina = mat(0xffd27a, { emissive: 0xffb938, emissiveIntensity: mom.noapte ? 1.7 : 0.5 });
        [[-0.6, 1.0], [0.6, 1.0]].forEach(([x, y]) => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.06), lumina); f.position.set(x, y, 0.92); grup.add(f); });
        const usa = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.06), mat(0x3ddc97)); usa.position.set(0, 0.43, 0.92); grup.add(usa);
        const trunchi = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 12), mat(0x7a5230)); trunchi.position.set(-2.1, 0.25, 0.9); grup.add(trunchi);
        const coroana = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 12), mat(mom.iarna ? 0xcbd5e1 : 0x2fbf84)); coroana.position.set(-2.1, 1.0, 0.9); grup.add(coroana);

        // fum din horn
        const fum = Array.from({ length: 5 }, () => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 12), new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0 }));
          grup.add(m); return m;
        });
        // ninsoare iarna
        let ninsoare = null, pozN = null;
        if (mom.iarna) {
          const n = 140; pozN = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) { pozN[i * 3] = (Math.random() - 0.5) * 9; pozN[i * 3 + 1] = Math.random() * 6; pozN[i * 3 + 2] = (Math.random() - 0.5) * 7; }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pozN, 3));
          ninsoare = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.9 }));
          scene.add(ninsoare);
        }

        const max = Math.max(...items.map((x) => x.valoare), 1);
        const orbe = items.map((x, i) => {
          const c = new THREE.Color(CULORI_UTIL[x.kind] || '#CBD5E1');
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.16 + 0.34 * (x.valoare / max), 24, 24), mat(c, { emissive: c, emissiveIntensity: 0.4 }));
          scene.add(m);
          return { m, ang: (i / items.length) * Math.PI * 2 };
        });

        let rot = 0.5, trage = false, ultim = 0, rid;
        const t0 = performance.now();
        const bucla = (ts) => {
          rid = requestAnimationFrame(bucla);
          if (!vis.current) return;
          try {
            const s = (ts - t0) / 1000;
            if (!trage) rot += 0.004;
            grup.rotation.y = rot;
            cam.position.x = Math.sin(s * 0.35) * 0.5; cam.lookAt(0, 1, 0);
            orbe.forEach((o, i) => { const a = o.ang + s * 0.5; o.m.position.set(Math.cos(a) * 2.5, 1.1 + Math.sin(s * 1.4 + i) * 0.25, Math.sin(a) * 2.5); });
            fum.forEach((m, i) => {
              const f = (s * 0.22 + i / fum.length) % 1;
              m.position.set(0.55 + Math.sin(f * 6 + i) * 0.12, 2.7 + f * 1.8, -0.3);
              m.scale.setScalar(0.1 + f * 0.32); m.material.opacity = (1 - f) * 0.5;
            });
            if (ninsoare) {
              for (let i = 0; i < pozN.length; i += 3) { pozN[i + 1] -= 0.014; pozN[i] += Math.sin(s + i) * 0.002; if (pozN[i + 1] < -0.3) pozN[i + 1] = 6; }
              ninsoare.geometry.attributes.position.needsUpdate = true;
            }
            renderer.render(scene, cam);
          } catch (e) { cancelAnimationFrame(rid); setOk(false); }
        };
        const cv = renderer.domElement;
        cv.addEventListener('pointerdown', (e) => { trage = true; ultim = e.clientX; });
        cv.addEventListener('pointermove', (e) => { if (trage) { rot += (e.clientX - ultim) * 0.01; ultim = e.clientX; } });
        const opreste = () => { trage = false; };
        cv.addEventListener('pointerup', opreste); cv.addEventListener('pointerleave', opreste);
        rid = requestAnimationFrame(bucla);
        curata = () => { cancelAnimationFrame(rid); renderer.dispose(); if (cv.parentNode) cv.parentNode.removeChild(cv); };
      } catch (e) { setOk(false); }
    })();
    return () => { oprit = true; curata(); };
  }, [cheie, aFostVizibil]);

  if (!ok) return null;
  return (
    <section className="casa">
      <h2>{t('casa.titlu')}</h2>
      <div ref={ref} className="casa-cv" />
      {valori.length ? (
        <div className="legenda">{valori.map((x) => (
          <span key={x.nume}><i style={{ background: CULORI_UTIL[x.kind] || '#CBD5E1' }} />{x.nume} · {formatLei(x.valoare)}</span>))}</div>
      ) : <p className="casa-p">{t('casa.fara_date')}</p>}
      <p className="casa-p">{t('casa.ajutor')}</p>
    </section>
  );
}
