'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '@/lib/t';
import { formatLei, formatData, lunaNume } from '@/lib/format';
import { iconCat, useCount } from '@/lib/ui';

const FUNDAL = [
  'linear-gradient(160deg,#1E3A8A,#7C3AED)', 'linear-gradient(160deg,#0E2547,#18A9E0)', 'linear-gradient(160deg,#0B3B3A,#34E0B5)',
  'linear-gradient(160deg,#4C1D95,#EC4899)', 'linear-gradient(160deg,#134E4A,#F5C86B)', 'linear-gradient(160deg,#0B1F3A,#34E0B5)',
];
const Numar = ({ v }) => <strong className="story-n">{formatLei(useCount(v))}</strong>;

// „Povestea lunii”: rezumat în câteva ecrane, care se schimbă singure (ca Stories)
export default function Poveste({ r, luna, scor, inchide, inceput = 0 }) {
  const nume = lunaNume(luna);
  const [i, setI] = useState(inceput);
  const sl = [];
  sl.push(<><span className="story-ic">✨</span><h2>{t('story.intro', { luna: nume })}</h2><p>{t('story.intro_sub')}</p></>);
  sl.push(<><p>{t('story.cheltuit')}</p><Numar v={r.cheltuit} />{r.vs !== null && <p>{r.vs <= 0 ? t('story.mai_putin', { p: Math.abs(r.vs) }) : t('story.mai_mult', { p: r.vs })}</p>}</>);
  if (r.top.length) {
    const [n, v] = r.top[0];
    sl.push(<><p>{t('story.top')}</p><span className="story-ic">{iconCat(n)}</span><h2>{n}</h2><strong className="story-n sm">{formatLei(v)}</strong>
      <p>{t('story.din_total', { p: Math.round((v / Math.max(r.cheltuit, 1)) * 100) })}</p>
      {r.top.slice(1).map(([n2, v2]) => <p key={n2} className="story-li">{iconCat(n2)} {n2} · {formatLei(v2)}</p>)}</>);
  }
  if (r.scumpa) sl.push(<><p>{t('story.zi_scumpa')}</p><span className="story-ic">📅</span><h2>{formatData(r.scumpa.data)}</h2><strong className="story-n sm">{formatLei(r.scumpa.suma)}</strong>{r.fara > 0 && <p>{t('story.fara_zile', { n: r.fara === 1 ? 'o zi' : `${r.fara} zile` })}</p>}</>);
  sl.push(r.rata !== null
    ? <><span className="story-ic">{r.rata >= 0.2 ? '🌱' : r.rata >= 0 ? '⚖️' : '⚠️'}</span><h2>{t('story.rata', { p: Math.round(r.rata * 100) })}</h2></>
    : <><p>{t('story.medie')}</p><strong className="story-n">{formatLei(r.medie)}</strong></>);
  sl.push(<><p>{t('story.scor')}</p><strong className="story-n big">{scor}<small>/100</small></strong>
    <button className="story-b" onClick={distribuie}>{t('story.distribuie')}</button></>);
  const n = sl.length;

  async function distribuie() {
    const text = t('story.share', { luna: nume, suma: formatLei(r.cheltuit), scor });
    try { if (navigator.share) await navigator.share({ title: 'LifeHub365', text }); else await navigator.clipboard.writeText(text); } catch (e) { /* anulat */ }
  }
  useEffect(() => {
    if (i >= n - 1) return undefined;
    const id = setTimeout(() => setI(i + 1), 6000);
    return () => clearTimeout(id);
  }, [i, n]);

  return createPortal(
    <div className="story" style={{ background: FUNDAL[i % FUNDAL.length] }}>
      <div className="story-bars">{sl.map((_, k) => <i key={k} className={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
      <button className="story-x" onClick={inchide} aria-label={t('story.inchide')}>✕</button>
      <div className="story-c" key={i}>{sl[i]}</div>
      <button className="story-z st" aria-label="‹" onClick={() => setI(Math.max(i - 1, 0))} />
      <button className="story-z dr" aria-label="›" onClick={() => (i >= n - 1 ? inchide() : setI(i + 1))} />
    </div>,
    document.body
  );
}
