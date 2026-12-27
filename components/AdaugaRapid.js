'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi } from '@/lib/format';
import { iconCat, culoareCat, REGULI } from '@/lib/ui';
import { efect } from './Stari';
import { utilitateDinText, legaUtilitate } from '@/lib/ui';


function calc(expr) {
  const tk = expr.replace(/,/g, '.').replace(/[x×]/gi, '*').match(/\d+(?:\.\d+)?|[+\-*/]/g) || [];
  const nums = [Number(tk[0])], ops = [];
  for (let i = 1; i < tk.length; i += 2) {
    const op = tk[i], n = Number(tk[i + 1]);
    if (op === '*') nums[nums.length - 1] *= n; else if (op === '/') nums[nums.length - 1] /= (n || 1); else { ops.push(op); nums.push(n); }
  }
  return nums.reduce((s, n, i) => (i === 0 ? n : ops[i - 1] === '+' ? s + n : s - n), 0);
}

function analiza(text) {
  const expr = [...text.matchAll(/\d+(?:[.,]\d{1,2})?(?:\s*[+\-*/x×]\s*\d+(?:[.,]\d{1,2})?)+/g)];
  const nums = expr.length ? expr : [...text.matchAll(/\d+(?:[.,]\d{1,2})?/g)];
  if (!nums.length) return null;
  const m = nums[nums.length - 1];
  const suma = expr.length ? Math.round(calc(m[0]) * 100) / 100 : Number(m[0].replace(',', '.'));
  if (!(suma > 0)) return null;
  let desc = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\b(lei|ron)\b/gi, '').replace(/^[\s+\-]+/, '').replace(/\s+/g, ' ').trim();
  const venit = text.trim().startsWith('+') || /(salariu|venit|primit|incasat|încasat|bonus|pensie|dividend|rambursare|restituire)/i.test(text);
  const g = REGULI.find(([, rx]) => rx.test(text + ' '));
  const catNume = venit ? (/salariu/i.test(text) ? 'Salariu' : 'Alte venituri') : g ? g[0] : 'Altele';
  if (!desc) desc = catNume;
  return { suma, desc: desc.charAt(0).toUpperCase() + desc.slice(1), venit, catNume };
}

const EXEMPLE = ['cafea 15', 'salariu 3500', 'Lidl 200', 'uber 20', 'benzină 150', 'apă canal 200', 'Netflix 49', 'farmacie 80', 'curent 340', 'pizza 60', 'chirie 1800', 'taxi 35', 'Kaufland 320', 'gaze 180', 'parcare 12', 'abonament sală 150', 'pâine 8', 'doctor 150', 'internet 70', 'cadou 120', 'Lidl 120+80'];

export default function AdaugaRapid({ hh, user, cats, reload, setErr, gata }) {
  const [text, setText] = useState('');
  const [catId, setCatId] = useState('');
  const [txt, setTxt] = useState('');
  useEffect(() => {
    let stop = false;
    const timere = [];
    const asteapta = (ms) => new Promise((r) => { timere.push(setTimeout(r, ms)); });
    (async () => {
      for (let i = 0; !stop; i++) {
        const full = EXEMPLE[i % EXEMPLE.length];
        for (let k = 1; k <= full.length && !stop; k++) { setTxt(full.slice(0, k)); await asteapta(70); }
        await asteapta(2200);
        for (let k = full.length - 1; k >= 0 && !stop; k--) { setTxt(full.slice(0, k)); await asteapta(28); }
        await asteapta(350);
      }
    })();
    return () => { stop = true; timere.forEach(clearTimeout); };
  }, []);
  const a = analiza(text);
  const lista = cats.filter((c) => c.kind === (a?.venit ? 'income' : 'expense'));
  const cat = lista.find((c) => c.id === catId) || lista.find((c) => c.name === a?.catNume);

  const leg = a && !a.venit && (cat?.name === 'Utilități' || !cat) ? utilitateDinText(a.desc) : null;

  async function salveaza(e) {
    e.preventDefault();
    if (!a) return;
    const tabel = a.venit ? 'incomes' : 'expenses';
    const date = a.venit
      ? { income_date: azi() }
      : { expense_date: azi(), paid_by: user.id };
    const { data: nou, error } = await supabase.from(tabel).insert({ household_id: hh, category_id: cat?.id || null, description: a.desc, amount: a.suma, created_by: user.id, ...date }).select('id').single();
    if (error) return setErr(errMsg(error));
    if (leg && nou) await legaUtilitate({ hh, userId: user.id, kind: leg, expenseId: nou.id, amount: a.suma, date: azi() });
    setText(''); setCatId(''); reload();
    if (a.venit) efect('monede');
    if (gata) gata();
  }

  return (
    <form className="rapid" onSubmit={salveaza}>
      <div className="rapid-row">
        <div className="rapid-in">
          <input aria-label={t('rapid.titlu')} value={text} onChange={(e) => { setText(e.target.value); setCatId(''); }} autoComplete="off" enterKeyHint="done" />
          {!text && <span className="ph" aria-hidden="true">{t('rapid.pre')}<b>{txt}</b><i className="caret" /></span>}
        </div>
        <button className="go" disabled={!a} aria-label={t('rapid.adauga')}>→</button>
      </div>
      {a && leg && <small className="rapid-leg">{t('rapid.legat', { sec: t('util.sec.' + leg) })}</small>}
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
