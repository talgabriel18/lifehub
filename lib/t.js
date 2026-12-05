import ro from '@/locales/ro.json';
// Pentru o limbă nouă: adaugi locales/en.json și îl pui aici. Implicit rămâne româna.
const LIMBI = { ro };
export const LIMBA = 'ro';
export function t(cheie, vars) {
  let s = cheie.split('.').reduce((o, k) => (o ? o[k] : undefined), LIMBI[LIMBA]) ?? cheie;
  if (vars) for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
  return s;
}
// Mesajele proprii (în română) trec; cele tehnice în engleză devin mesaj generic.
export const errMsg = (e) => (/[ăâîșț]/i.test(e?.message || '') ? e.message : t('errors.generica'));
