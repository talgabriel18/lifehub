'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatLei, azi, lunaNume, num, formatData, addMonths, zile, zileTxt } from '@/lib/format';
import { iconCat, culoareCat, etichetaZi } from '@/lib/ui';
import Foaie from './Foaie';
import Gol, { efect } from './Stari';
import { utilitateDinText, legaUtilitate } from '@/lib/ui';

const zi = (n) => { const d = new Date(azi() + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };


export default function Tranzactii({ kind, hh, user, members, cats, items, reload, setErr, start, anunta }) {
  const venit = kind === 'venituri';
  const tabel = venit ? 'incomes' : 'expenses';
  const dcol = venit ? 'income_date' : 'expense_date';
  const lista = cats.filter((c) => c.kind === (venit ? 'income' : 'expense'));
  const gol = { id: null, description: '', amount: '', category_id: '', date: azi(), paid_by: user.id, split: false };
  const [f, setF] = useState(gol);
  const [arata, setArata] = useState(!!start);
  const [luna, setLuna] = useState(azi().slice(0, 7));
  const [q, setQ] = useState('');
  const [fc, setFc] = useState('');
  useEffect(() => { if (start) setArata(true); }, [start]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const inchide = () => { setArata(false); setF(gol); };
  const cat = (id) => cats.find((c) => c.id === id)?.name || t('exp.fara_cat');
  const muta = (n) => { const [y, m] = luna.split('-').map(Number); setLuna(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)); };

  const dinLuna = items.filter((x) => x[dcol].slice(0, 7) === luna);
  const prezente = [...new Set(dinLuna.map((x) => x.category_id || ''))];
  const fcEf = prezente.includes(fc) ? fc : '';
  const vizibile = dinLuna.filter((x) => (fcEf === '' || (x.category_id || '') === fcEf) && x.description.toLowerCase().includes(q.toLowerCase()));
  const total = vizibile.reduce((s, x) => s + Number(x.amount), 0);
  const grupuri = {};
  vizibile.forEach((x) => { (grupuri[x[dcol]] = grupuri[x[dcol]] || []).push(x); });
  const zileL = Object.keys(grupuri).sort().reverse();

  async function salveaza(e) {
    e.preventDefault();
    const row = { description: f.description, amount: num(f.amount), category_id: f.category_id || null, [dcol]: f.date };
    if (!venit) row.paid_by = f.paid_by;
    let id = f.id, error;
    if (f.id) ({ error } = await supabase.from(tabel).update(row).eq('id', f.id));
    else {
      const r = await supabase.from(tabel).insert({ ...row, household_id: hh, created_by: user.id }).select('id').single();
      error = r.error; id = r.data?.id;
    }
    if (error) return setErr(errMsg(error));
    if (!venit && id) {
      const cn = cats.find((c) => c.id === row.category_id)?.name;
      if (f.id) await supabase.from('utility_readings').update({ amount: row.amount }).eq('note', 'exp:' + id);
      else if (cn === 'Utilități' || !cn) {
        const k = utilitateDinText(row.description);
        if (k) await legaUtilitate({ hh, userId: user.id, kind: k, expenseId: id, amount: row.amount, date: row.expense_date });
      }
    }
    if (!venit && id) {
      if (f.split) { const r = await supabase.rpc('split_expense_equally', { p_expense_id: id }); if (r.error) setErr(errMsg(r.error)); }
      else if (f.id) {
        await supabase.from('expense_shares').delete().eq('expense_id', id);
        await supabase.from('expenses').update({ is_split: false }).eq('id', id);
      }
    }
    const nou = !f.id;
    inchide(); reload();
    if (anunta) anunta(t('toast.salvat'));
    if (venit && nou) efect('monede');
  }
  function editeaza(x) {
    setF({ id: x.id, description: x.description, amount: String(x.amount), category_id: x.category_id || '', date: x[dcol], paid_by: x.paid_by || user.id, split: !!x.is_split });
  }
  async function sterge(id) {
    const x = items.find((r) => r.id === id);
    await supabase.from(tabel).delete().eq('id', id);
    if (!venit) await supabase.from('utility_readings').delete().eq('note', 'exp:' + id);
    inchide(); reload();
    if (anunta && x) anunta(t('toast.sters'), async () => { await supabase.from(tabel).insert(x); reload(); });
  }

  return (
    <>
      <div className="nav-per">
        <button className="ghost" onClick={() => muta(-1)} aria-label="‹">‹</button>
        <b>{lunaNume(luna)} {luna.slice(0, 4)}</b>
        <button className="ghost" onClick={() => muta(1)} aria-label="›">›</button>
      </div>
      <section className="sumar">
        <div><small>{t('tr.total_luna')}</small><b className={venit ? 'pos' : ''}>{venit ? '+' : ''}{formatLei(total)}</b></div>
        <button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button>
      </section>
      {prezente.length > 1 && (
        <div className="chips">
          <button className={fcEf === '' ? 'on' : ''} onClick={() => setFc('')}>{t('doc.toate')}</button>
          {prezente.map((id) => <button key={id || 'x'} className={fcEf === id ? 'on' : ''} onClick={() => setFc(id)}>{iconCat(cat(id))} {cat(id)}</button>)}
        </div>)}
      <input type="search" className="cauta" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('tr.cauta')} />

      {zileL.length ? zileL.map((d) => (
        <div key={d} className="grup">
          <div className="grup-h"><span>{etichetaZi(d)}</span><span>{formatLei(grupuri[d].reduce((s, x) => s + Number(x.amount), 0))}</span></div>
          <ul className="card">{grupuri[d].map((x) => (
            <li key={x.id}>
              <button className="rand" onClick={() => editeaza(x)}>
                <span className="cico" style={{ background: culoareCat(cat(x.category_id)) + '24' }}>{iconCat(cat(x.category_id))}</span>
                <span className="info"><b>{x.description}</b><small>{cat(x.category_id)}{x.is_split ? ` · ${t('exp.impartit')}` : ''}</small></span>
                <span className={`sum ${venit ? 'pos' : ''}`}>{venit ? '+' : '−'}{formatLei(x.amount)}</span>
              </button>
            </li>))}</ul>
        </div>)) : <Gol ic={venit ? '💰' : '🧾'} titlu={t('gol.' + kind + '.t')} text={t('gol.' + kind + '.d')} buton={t('gol.' + kind + '.b')} onClick={() => setArata(true)} />}

      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('tr.editeaza') : venit ? t('tr.adauga_venit') : t('tr.adauga_chelt')} inchide={inchide}>
        <form onSubmit={salveaza}>
          <label>{t('exp.suma')}<input required inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
          <label>{t('exp.descriere')}<input required value={f.description} onChange={set('description')} /></label>
          <label>{t('exp.categorie')}
            <select value={f.category_id} onChange={set('category_id')}>
              <option value="">{t('exp.fara_cat')}</option>
              {lista.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <label>{t('exp.data')}<input type="date" value={f.date} onChange={set('date')} /></label>
          <div className="chips">{[0, 1, 2].map((n) => <button type="button" key={n} className={f.date === zi(n) ? 'on' : ''} onClick={() => setF({ ...f, date: zi(n) })}>{t(['common.astazi', 'common.ieri', 'common.alaltaieri'][n])}</button>)}</div>
          {!venit && members.length > 1 && <>
            <label>{t('exp.platit_de')}
              <select value={f.paid_by} onChange={set('paid_by')}>{members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}</select></label>
            <label className="chk"><input type="checkbox" checked={f.split} onChange={set('split')} />{t('exp.imparte')}</label></>}
          <button>{f.id ? t('tr.salveaza') : t('common.salveaza')}</button>
          {f.id && <button type="button" className="danger" onClick={() => sterge(f.id)}>{t('common.sterge')}</button>}
        </form>
      </Foaie>
    </>
  );
}

const RECUR = { none: 'bills.nu', monthly: 'bills.lunar', quarterly: 'bills.trimestrial', yearly: 'bills.anual' };

export function Scadente({ hh, user, bills, cats, reload, setErr, start, anunta }) {
  const gol = { id: null, title: '', amount: '', due_date: azi(), recurrence: 'none', category_id: '' };
  const [f, setF] = useState(gol);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [arata, setArata] = useState(!!start);
  useEffect(() => { if (start) setArata(true); }, [start]);
  const inchide = () => { setArata(false); setF(gol); };

  async function salveaza(e) {
    e.preventDefault();
    const row = { title: f.title, amount: f.amount ? num(f.amount) : null, due_date: f.due_date, recurrence: f.recurrence, category_id: f.category_id || null };
    const r = f.id ? await supabase.from('bills').update(row).eq('id', f.id) : await supabase.from('bills').insert({ ...row, household_id: hh, created_by: user.id });
    if (r.error) return setErr(errMsg(r.error));
    inchide(); reload();
    if (anunta) anunta(t('toast.salvat'));
  }
  async function plateste(b) {
    await supabase.from('bills').update({ paid: true, paid_at: new Date().toISOString() }).eq('id', b.id);
    if (b.amount != null) await supabase.from('expenses').insert({ household_id: hh, category_id: b.category_id, description: b.title, amount: b.amount, expense_date: azi(), paid_by: user.id, created_by: user.id });
    if (b.recurrence !== 'none') {
      const n = { monthly: 1, quarterly: 3, yearly: 12 }[b.recurrence];
      await supabase.from('bills').insert({ household_id: hh, title: b.title, amount: b.amount, category_id: b.category_id, due_date: addMonths(b.due_date, n), recurrence: b.recurrence, created_by: user.id });
    }
    reload();
    if (anunta) anunta(t('toast.platit'));
  }
  function editeaza(b) {
    setF({ id: b.id, title: b.title, amount: b.amount != null ? String(b.amount) : '', due_date: b.due_date, recurrence: b.recurrence, category_id: b.category_id || '' });
  }
  async function sterge(id) {
    const x = bills.find((r) => r.id === id);
    await supabase.from('bills').delete().eq('id', id); inchide(); reload();
    if (anunta && x) anunta(t('toast.sters'), async () => { await supabase.from('bills').insert(x); reload(); });
  }
  const ang = angajamente(bills);
  const stare = (b) => { const z = zile(b.due_date); return b.paid ? '' : z < 0 ? t('alerte.restanta', { n: zileTxt(-z) }) : z === 0 ? t('alerte.azi') : ''; };

  return (
    <>
      <div className="bar-top"><h2>{t('sub.scadente')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('tr.editeaza') : t('bills.nou')} inchide={inchide}>
      <form onSubmit={salveaza}>
        <label>{t('bills.titlu')}<input required value={f.title} onChange={set('title')} /></label>
        <label>{t('bills.suma')}<input inputMode="decimal" value={f.amount} onChange={set('amount')} /></label>
        <label>{t('bills.scadenta')}<input type="date" required value={f.due_date} onChange={set('due_date')} /></label>
        <label>{t('exp.categorie')}
          <select value={f.category_id} onChange={set('category_id')}>
            <option value="">{t('exp.fara_cat')}</option>
            {cats.filter((c) => c.kind === 'expense').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>{t('bills.recurenta')}
          <select value={f.recurrence} onChange={set('recurrence')}>{Object.entries(RECUR).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></label>
        <small className="muted">{t('bills.ajutor')}</small>
        <button>{f.id ? t('tr.salveaza') : t('common.adauga')}</button>
        {f.id && <button type="button" className="danger" onClick={() => sterge(f.id)}>{t('common.sterge')}</button>}
      </form>
      </Foaie>
      {ang > 0 && <div className="card ang"><small>{t('bills.angajamente')}</small><b>{t('bills.pe_luna_an', { x: formatLei(ang), y: formatLei(ang * 12) })}</b></div>}
      {bills.length ? (
        <ul className="card">{bills.map((b) => (
          <li key={b.id} style={b.paid ? { opacity: 0.5 } : null}>
            <span>{b.title}<br /><small className={!b.paid && zile(b.due_date) < 0 ? 'late' : ''}>{formatData(b.due_date)} · {t(RECUR[b.recurrence])}{stare(b) ? ` · ${stare(b)}` : ''}</small></span>
            <span className="sum">{b.amount != null ? formatLei(b.amount) : ''}<br />
              {b.paid ? <small>{t('bills.platita')}</small> : <button className="mini" onClick={() => plateste(b)}>{t('bills.plateste')}</button>}{' '}
              <button className="ghost mini" onClick={() => editeaza(b)}>{t('common.modifica')}</button>{' '}
              <button className="ghost mini" onClick={() => sterge(b.id)}>{t('common.sterge')}</button></span>
          </li>))}</ul>
      ) : <Gol ic="📅" titlu={t('gol.scadente.t')} text={t('gol.scadente.d')} buton={t('gol.scadente.b')} onClick={() => setArata(true)} />}
    </>
  );
}

// Cât te costă lunar scadențele care se repetă (trimestrial / anual împărțite la lună)
function angajamente(bills) {
  const f = { monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
  return bills.filter((b) => !b.paid && f[b.recurrence] && b.amount != null).reduce((s, b) => s + Number(b.amount) * f[b.recurrence], 0);
}
