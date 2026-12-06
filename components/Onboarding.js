'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t } from '@/lib/t';
import { azi } from '@/lib/format';

const UNIT = { apa: 'm³', electricitate: 'kWh', gaze: 'm³' };
const ICON = { apa: '💧', electricitate: '⚡', gaze: '🔥', internet_tv: '📡', telefonie: '📱' };
const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export default function Onboarding({ hh, user, nume, hhNume, proprietar, reload, gata }) {
  const [pas, setPas] = useState(0);
  const [gnume, setGnume] = useState(hhNume || '');
  const [alese, setAlese] = useState({ apa: true, electricitate: true, gaze: true, internet_tv: true, telefonie: false });
  const [venit, setVenit] = useState('');
  const [ocupat, setOcupat] = useState(false);

  async function termina() {
    setOcupat(true);
    try {
      if (proprietar && gnume.trim() && gnume.trim() !== hhNume) await supabase.from('households').update({ name: gnume.trim() }).eq('id', hh);
      const tipuri = Object.keys(alese).filter((k) => alese[k]);
      if (tipuri.length) {
        const { data } = await supabase.from('utilities').insert(tipuri.map((k) => ({ household_id: hh, kind: k, name: t('util.tip.' + k), unit: UNIT[k] || null, created_by: user.id }))).select('id,kind');
        const metrate = (data || []).filter((u) => UNIT[u.kind]);
        if (metrate.length) await supabase.from('reminders').insert(metrate.map((u) => ({ household_id: hh, utility_id: u.id, kind: 'meter', day_of_month: 25 })));
      }
      if (num(venit) > 0) {
        const { data: c } = await supabase.from('categories').select('id').eq('household_id', hh).eq('kind', 'income').eq('name', 'Salariu').limit(1);
        await supabase.from('incomes').insert({ household_id: hh, category_id: c?.[0]?.id || null, description: 'Salariu', amount: num(venit), income_date: azi(), created_by: user.id });
      }
    } catch (e) { /* continuăm: utilizatorul poate adăuga manual */ }
    localStorage.setItem('onb-' + hh, '1');
    await reload(); gata();
  }
  const omite = () => { localStorage.setItem('onb-' + hh, '1'); gata(); };

  return (
    <div className="sheet center">
      <div className="panel">
        <div className="pasi">{[0, 1, 2].map((i) => <i key={i} className={i <= pas ? 'on' : ''} />)}</div>
        {pas === 0 && (<>
          <h2>{t('onb.titlu1')}{nume ? `, ${nume}` : ''}!</h2>
          <p className="muted">{t('onb.text1')}</p>
          {proprietar && <label>{t('onb.gospodarie')}<input value={gnume} onChange={(e) => setGnume(e.target.value)} /></label>}
        </>)}
        {pas === 1 && (<>
          <h2>{t('onb.pas2')}</h2>
          <p className="muted">{t('onb.pas2_text')}</p>
          <div className="chips wrap">{Object.keys(ICON).map((k) => (
            <button key={k} className={alese[k] ? 'on' : ''} onClick={() => setAlese({ ...alese, [k]: !alese[k] })}>{ICON[k]} {t('util.tip.' + k)}</button>))}</div>
        </>)}
        {pas === 2 && (<>
          <h2>{t('onb.pas3')}</h2>
          <p className="muted">{t('onb.pas3_text')}</p>
          <label>{t('exp.suma')}<input inputMode="decimal" value={venit} onChange={(e) => setVenit(e.target.value)} /></label>
        </>)}
        <div className="onb-act">
          {pas > 0 ? <button className="ghost" onClick={() => setPas(pas - 1)}>{t('onb.inapoi')}</button> : <button className="ghost" onClick={omite}>{t('onb.omite')}</button>}
          {pas < 2 ? <button onClick={() => setPas(pas + 1)}>{t('onb.inainte')}</button> : <button disabled={ocupat} onClick={termina}>{t('onb.termina')}</button>}
        </div>
      </div>
    </div>
  );
}
