'use client';
import { t } from '@/lib/t';
export default function Eroare({ reset }) {
  return (
    <div className="auth"><div className="card pad center">
      <h2>{t('eroare.titlu')}</h2>
      <p className="muted">{t('eroare.text')}</p>
      <button onClick={() => reset()}>{t('eroare.buton')}</button>
    </div></div>
  );
}
