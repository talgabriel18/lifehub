import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/t';
import { zile, formatData, formatLei } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export const CULORI_UTIL = {
  apa: '#3AA0FF', electricitate: '#FFC83D', gaze: '#FF7A45', internet_tv: '#A78BFA',
  telefonie: '#3DDC97', intretinere: '#94A3B8', salubritate: '#6EE7B7', altele: '#CBD5E1',
};

export function useCount(val) {
  const [x, setX] = useState(0);
  const de = useRef(0);
  useEffect(() => {
    let raf, start;
    const from = de.current;
    const pas = (ts) => {
      start = start || ts;
      const p = Math.min((ts - start) / 700, 1);
      setX(from + (val - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(pas); else de.current = val;
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [val]);
  return x;
}

// Sumă în lei care se animează când se schimbă
export function Suma({ v }) { return formatLei(useCount(v)); }

const IC = { 'Locuință': '🏠', 'Utilități': '💡', 'Alimente': '🛒', 'Transport': '🚗', 'Sănătate': '💊', 'Abonamente': '🔁', 'Educație': '🎓', 'Distracție': '🎬', 'Haine': '👕', 'Altele': '🧾', 'Salariu': '💼', 'Alte venituri': '💰', 'Electricitate': '⚡', 'Apă și canal': '💧', 'Gaze naturale': '🔥', 'Internet și TV': '📡', 'Telefonie': '📱', 'Întreținere': '🏢', 'Salubritate': '♻️', 'Factura': '🧾', 'Fără categorie': '🏷️', 'Apă': '💧', 'Gaze': '🔥', 'Internet + TV': '📡' };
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

// Ghicește categoria unei cheltuieli după cuvinte uzuale (reguli simple, fără AI).
export const REGULI = [
  ['Alimente', /(cafea|mega|kaufland|lidl|carrefour|profi|penny|auchan|piata|piață|paine|pâine|mancare|mâncare|restaurant|pranz|prânz|cina|cină|pizza|glovo|tazz|supermarket|burger|kfc|mic dejun|patiserie|dulciuri|dedeman food|cora)/i],
  ['Transport', /(benzina|benzină|motorina|motorină|uber|bolt|taxi|metrou|autobuz|bilet tren|parcare|rca|itp|vigneta|vinietă|combustibil|cfr|omv|petrom|mol |rompetrol)/i],
  ['Locuință', /(chirie|intretinere|întreținere|rata|rată|asociatie|asociație|mobila|mobilă|dedeman|ikea|leroy)/i],
  ['Utilități', /(curent|gaze|apa |apă|internet|telefon|digi|enel|engie|vodafone|orange|telekom|factura|factură|salubritate|e-on|eon|hidroelectrica)/i],
  ['Sănătate', /(farmacie|doctor|medic|dentist|analize|medicamente|spital|clinica|clinică|catena|sensiblu|helpnet|dr\.? max)/i],
  ['Abonamente', /(netflix|spotify|hbo|youtube|abonament|disney|apple|icloud|google one|prime)/i],
  ['Distracție', /(cinema|film|concert|bar |club|teatru|joc|excursie|vacanta|vacanță|cadou|booking|airbnb)/i],
  ['Haine', /(haine|zara|pantofi|adidasi|adidași|geaca|geacă|rochie|incaltaminte|încălțăminte|h&m|answear|decathlon)/i],
  ['Educație', /(curs|cursuri|scoala|școala|carte|carti|cărți|meditatii|meditații|taxa scolara|udemy)/i],
];

export function ghiceste(text, venit = false) {
  if (venit) return /salariu|salary/i.test(text) ? 'Salariu' : 'Alte venituri';
  const g = REGULI.find(([, rx]) => rx.test(text + ' '));
  return g ? g[0] : 'Altele';
}

// „200 apă canal” scris ca cheltuială apare și la Utilități › Apă (la fel pentru curent și gaze)
const NU_LIT = 'a-zăâîșțş';
const RX = {
  apa: new RegExp(`(^|[^${NU_LIT}])ap[ăa]($|[^${NU_LIT}])|canal|apa nova`, 'i'),
  electricitate: /curent|electric|enel|e-?on\b|hidroelectrica|ppc/i,
  gaze: new RegExp(`(^|[^${NU_LIT}])gaz(e)?($|[^${NU_LIT}])|engie|distrigaz`, 'i'),
};
const UNIT = { apa: 'm³', electricitate: 'kWh', gaze: 'm³' };

export function utilitateDinText(text) {
  for (const k of ['apa', 'gaze', 'electricitate']) if (RX[k].test(String(text))) return k;
  return null;
}

// Creează (dacă lipsește) utilitatea și factura lunii, legate de cheltuiala respectivă (note = „exp:ID”)
export async function legaUtilitate({ hh, userId, kind, expenseId, amount, date }) {
  const per = date.slice(0, 7) + '-01';
  const { data: lista } = await supabase.from('utilities').select('id,unit_price,fixed_fee').eq('household_id', hh).eq('kind', kind).limit(1);
  let ut = lista && lista[0];
  if (!ut) {
    const r = await supabase.from('utilities').insert({ household_id: hh, kind, name: t('util.sec.' + kind), unit: UNIT[kind], unit_price: 0, fixed_fee: 0, vat_rate: 0, created_by: userId }).select('id,unit_price,fixed_fee').single();
    if (r.error) return false;
    ut = r.data;
  }
  const { data: ex } = await supabase.from('utility_readings').select('id,note').eq('utility_id', ut.id).eq('period', per).limit(1);
  const veche = ex && ex[0];
  if (veche) {
    if ((veche.note || '').startsWith('exp:')) return false;   // luna are deja o cheltuială legată
    return !(await supabase.from('utility_readings').update({ amount, note: 'exp:' + expenseId }).eq('id', veche.id)).error;
  }
  return !(await supabase.from('utility_readings').insert({
    utility_id: ut.id, household_id: hh, period: per, consumption: null, unit_price: ut.unit_price, fixed_fee: ut.fixed_fee, vat_rate: 0, amount, note: 'exp:' + expenseId,
  })).error;
}
