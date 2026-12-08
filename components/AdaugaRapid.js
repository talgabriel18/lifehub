'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi } from '@/lib/format';
import { iconCat, culoareCat, REGULI } from '@/lib/ui';


function analiza(text) {
  const nums = [...text.matchAll(/\d+(?:[.,]\d{1,2})?/g)];
  if (!nums.length) return null;
  const m = nums[nums.length - 1];
  const suma = Number(m[0].replace(',', '.'));
  if (!(suma > 0)) return null;
  let desc = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\b(lei|ron)\b/gi, '').replace(/^[\s+\-]+/, '').replace(/\s+/g, ' ').trim();
  const venit = text.trim().startsWith('+') || /(salariu|venit|primit|incasat|încasat|bonus|pensie|dividend|rambursare|restituire)/i.test(text);
  const g = REGULI.find(([, rx]) => rx.test(text + ' '));
  const catNume = venit ? (/salariu/i.test(text) ? 'Salariu' : 'Alte venituri') : g ? g[0] : 'Altele';
  if (!desc) desc = catNume;
  return { suma, desc: desc.charAt(0).toUpperCase() + desc.slice(1), venit, catNume };
}

const EXEMPLE = ['uber 25', 'Lidl 200', 'benzină 150', 'cafea 15', 'salariu 4500', 'Netflix 49', 'farmacie 80', 'chirie 1800', 'pizza 60', 'abonament sală 150', 'Kaufland 320', 'factură internet 70'];

export default function AdaugaRapid({ hh, user, cats, reload, setErr, gata }) {
  const [text, setText] = useState('');
  const [catId, setCatId] = useState('');
  const [ex, setEx] = useState(0);
  useEffect(() => { const id = setInterval(() => setEx((x) => (x + 1) % EXEMPLE.length), 3200); return () => clearInterval(id); }, []);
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
        <div className="rapid-in">
          <input aria-label={t('rapid.titlu')} value={text} onChange={(e) => { setText(e.target.value); setCatId(''); }} autoComplete="off" enterKeyHint="done" />
          {!text && <span className="ph" key={ex} aria-hidden="true">{t('rapid.ex', { x: EXEMPLE[ex] })}</span>}
        </div>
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
