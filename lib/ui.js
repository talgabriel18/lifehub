import { useEffect, useState } from 'react';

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
