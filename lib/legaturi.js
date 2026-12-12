import { supabase } from '@/lib/supabase';
import { t } from '@/lib/t';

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
