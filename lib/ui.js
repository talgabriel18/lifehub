import { useEffect, useState } from 'react';
import { t } from '@/lib/t';
import { zile, formatData } from '@/lib/format';

export const CULORI_UTIL = {
  apa: '#3AA0FF', electricitate: '#FFC83D', gaze: '#FF7A45', internet_tv: '#A78BFA',
  telefonie: '#3DDC97', intretinere: '#94A3B8', salubritate: '#6EE7B7', altele: '#CBD5E1',
};

export function useCount(val) {
  const [x, setX] = useState(0);
  useEffect(() => {
    let raf, start;
    const pas = (ts) => {
      start = start || ts;
      const p = Math.min((ts - start) / 700, 1);
      setX(val * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [val]);
  return x;
}

const IC = { 'Locuință': '🏠', 'Utilități': '💡', 'Alimente': '🛒', 'Transport': '🚗', 'Sănătate': '💊', 'Abonamente': '🔁', 'Educație': '🎓', 'Distracție': '🎬', 'Haine': '👕', 'Altele': '🧾', 'Salariu': '💼', 'Alte venituri': '💰', 'Electricitate': '⚡', 'Apă și canal': '💧', 'Gaze naturale': '🔥', 'Internet și TV': '📡', 'Telefonie': '📱', 'Întreținere': '🏢', 'Salubritate': '♻️', 'Factura': '🧾', 'Fără categorie': '🏷️' };
const PAL = ['#10B79B', '#5B8DEF', '#F5A524', '#EF5B7B', '#8B7CF6', '#14B8D4', '#F27D4A', '#6FBF4B'];
export const iconCat = (n) => IC[n] || '🏷️';
export function culoareCat(n = '') {
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PAL[h % PAL.length];
}
export function etichetaZi(d) {
  const z = zile(d);
  return z === 0 ? t('common.astazi') : z === -1 ? t('common.ieri') : formatData(d);
}
