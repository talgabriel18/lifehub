'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi } from '@/lib/format';
import { iconCat, culoareCat } from '@/lib/ui';

const REGULI = [
  ['Alimente', /(cafea|mega|kaufland|lidl|carrefour|profi|penny|auchan|piata|piață|paine|pâine|mancare|mâncare|restaurant|pranz|prânz|cina|cină|pizza|glovo|tazz|supermarket|burger|kfc|mic dejun|patiserie|dulciuri)/i],
  ['Transport', /(benzina|benzină|motorina|motorină|uber|bolt|taxi|metrou|autobuz|bilet tren|parcare|rca|itp|vigneta|vinietă|combustibil|cfr)/i],
  ['Locuință', /(chirie|intretinere|întreținere|rata|rată|asociatie|asociație|mobila|mobilă)/i],
  ['Utilități', /(curent|gaze|apa |apă|internet|telefon|digi|enel|engie|vodafone|orange|telekom|factura|factură|salubritate)/i],
  ['Sănătate', /(farmacie|doctor|medic|dentist|analize|medicamente|spital|clinica|clinică)/i],
  ['Abonamente', /(netflix|spotify|hbo|youtube|abonament|disney|apple|icloud)/i],
  ['Distracție', /(cinema|film|concert|bar |club|teatru|joc|excursie|vacanta|vacanță|cadou)/i],
  ['Haine', /(haine|zara|pantofi|adidasi|adidași|geaca|geacă|rochie|incaltaminte|încălțăminte)/i],
  ['Educație', /(curs|cursuri|scoala|școala|carte|carti|cărți|meditatii|meditații|taxa scolara)/i],
];

function analiza(text) {
  const nums = [...text.matchAll(/\d+(?:[.,]\d{1,2})?/g)];
  if (!nums.length) return null;
  const m = nums[nums.length - 1];
  const suma = Number(m[0].replace(',', '.'));
  if (!(suma > 0)) return null;
  let desc = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\b(lei|ron)\b/gi, '').replace(/^[\s+\-]+/, '').replace(/\s+/g, ' ').trim();
  const venit = text.trim().startsWith('+') || /(salariu|venit|primit|incasat|încasat|bonus)/i.test(text);
  const g = REGULI.find(([, rx]) => rx.test(text + ' '));
  const catNume = venit ? (/salariu/i.test(text) ? 'Salariu' : 'Alte venituri') : g ? g[0] : 'Altele';
  if (!desc) desc = catNume;
  return { suma, desc: desc.charAt(0).toUpperCase() + desc.slice(1), venit, catNume };
}

export default function AdaugaRapid({ hh, user, cats, reload, setErr, gata }) {
  const [text, setText] = useState('');
  const [catId, setCatId] = useState('');
  const a = analiza(text);
  const lista = cats.filter((c) => c.kind === (a?.venit ? 'income' : 'expense'));
  const cat = lista.find((c) => c.id === catId) || lista.find((c) => c.name === a?.catNume);

  async function salveaza(e) {
    e.preventDefault();
    if (!a) return;
    const tabel = a.venit ? 'incomes' : 'expenses';
    const date = a.venit
      ? { income_date: azi() }
      : { expense_date: azi(), paid_by: user.id };
    const { error } = await supabase.from(tabel).insert({ household_id: hh, category_id: cat?.id || null, description: a.desc, amount: a.suma, created_by: user.id, ...date });
    if (error) return setErr(errMsg(error));
    setText(''); setCatId(''); reload();
    if (gata) gata();
  }

  return (
    <form className="rapid" onSubmit={salveaza}>
      <div className="rapid-row">
        <input aria-label={t('rapid.titlu')} value={text} onChange={(e) => { setText(e.target.value); setCatId(''); }} placeholder={t('rapid.placeholder')} autoComplete="off" enterKeyHint="done" />
        <button className="go" disabled={!a} aria-label={t('rapid.adauga')}>→</button>
      </div>
      {a && (
        <div className="rapid-prev">
          <span className="cico" style={{ background: culoareCat(cat?.name || '') + '30' }}>{iconCat(cat?.name)}</span>
          <span className="info"><b>{a.desc}</b>
            <select className="mini-sel" value={cat?.id || ''} onChange={(e) => setCatId(e.target.value)} aria-label={t('exp.categorie')}>
              <option value="">{t('exp.fara_cat')}</option>
              {lista.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></span>
          <span className={`sum ${a.venit ? 'pos' : ''}`}>{a.venit ? '+' : '−'}{formatLei(a.suma)}</span>
        </div>)}
    </form>
  );
}
