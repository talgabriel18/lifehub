'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { t, errMsg } from '@/lib/t';
import { formatData, zile, zileTxt } from '@/lib/format';
import Foaie from './Foaie';
import Gol from './Stari';

const CATEGORII = ['identitate', 'locuinta', 'auto', 'sanatate', 'asigurari', 'garantii', 'contracte', 'facturi', 'altele'];
const MAX = 15 * 1024 * 1024;
const icon = (p) => (/\.pdf$/i.test(p) ? '📄' : /\.(png|jpe?g|webp|heic)$/i.test(p) ? '🖼️' : '📎');

export default function Documente({ hh, user, documents, reload, setErr, start }) {
  const gol = { id: null, title: '', category: 'altele', expires_on: '', remind_days: '30', notes: '' };
  const [f, setF] = useState(gol);
  const [fisier, setFisier] = useState(null);
  const [cheieF, setCheieF] = useState(0);
  const [filtru, setFiltru] = useState('toate');
  const [q, setQ] = useState('');
  const [ocupat, setOcupat] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [arata, setArata] = useState(!!start);
  useEffect(() => { if (start) setArata(true); }, [start]);
  const inchide = () => { setArata(false); setF(gol); setFisier(null); };

  async function salveaza(e) {
    e.preventDefault();
    setOcupat(true);
    try {
      const date = { title: f.title.trim() || fisier?.name || '', category: f.category, expires_on: f.expires_on || null, remind_days: Number(f.remind_days) || 30, notes: f.notes || null };
      if (f.id) {
        const { error } = await supabase.from('documents').update(date).eq('id', f.id);
        if (error) throw error;
      } else {
        if (!fisier) throw new Error('Alege un fișier.');
        if (fisier.size > MAX) throw new Error(t('doc.prea_mare'));
        const cale = `${hh}/${crypto.randomUUID()}-${fisier.name.replace(/[^\w.\-]+/g, '_')}`;
        const up = await supabase.storage.from('documents').upload(cale, fisier, { contentType: fisier.type || undefined });
        if (up.error) throw up.error;
        const { error } = await supabase.from('documents').insert({ ...date, household_id: hh, file_path: cale, created_by: user.id });
        if (error) { await supabase.storage.from('documents').remove([cale]); throw error; }
      }
      inchide(); setCheieF(cheieF + 1); reload();
    } catch (er) { setErr(errMsg(er)); }
    setOcupat(false);
  }
  async function deschide(d) {
    const w = window.open('', '_blank');
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(d.file_path, 120);
    if (error || !data) { if (w) w.close(); return setErr(t('errors.generica')); }
    if (w) w.location.href = data.signedUrl; else window.location.href = data.signedUrl;
  }
  async function sterge(d) {
    if (!window.confirm(t('doc.confirma_sterge'))) return;
    await supabase.storage.from('documents').remove([d.file_path]);
    await supabase.from('documents').delete().eq('id', d.id);
    reload();
  }
  function editeaza(d) {
    setF({ id: d.id, title: d.title, category: d.category || 'altele', expires_on: d.expires_on || '', remind_days: String(d.remind_days ?? 30), notes: d.notes || '' });
  }

  const lista = documents
    .filter((d) => (filtru === 'toate' || d.category === filtru) && d.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.expires_on || '9999').localeCompare(b.expires_on || '9999'));

  return (
    <>
      <div className="bar-top"><h2>{t('pag.documente')}</h2><button className="plus" onClick={() => setArata(true)} aria-label={t('common.adauga')}>+</button></div>
      <Foaie deschis={arata || !!f.id} titlu={f.id ? t('tr.editeaza') : t('doc.incarca')} inchide={inchide}>
      <form onSubmit={salveaza}>
        {!f.id && <label>{t('doc.fisier')}<input key={cheieF} type="file" accept="application/pdf,image/*" required onChange={(e) => setFisier(e.target.files[0] || null)} /></label>}
        <label>{t('doc.titlu_doc')}<input value={f.title} onChange={set('title')} placeholder={fisier?.name || ''} /></label>
        <label>{t('exp.categorie')}
          <select value={f.category} onChange={set('category')}>{CATEGORII.map((k) => <option key={k} value={k}>{t('doc.cat.' + k)}</option>)}</select></label>
        <label>{t('doc.expira')}<input type="date" value={f.expires_on} onChange={set('expires_on')} /></label>
        {f.expires_on && <label>{t('doc.memento_zile')}<input type="number" min="1" max="365" value={f.remind_days} onChange={set('remind_days')} /></label>}
        <label>{t('doc.note')}<input value={f.notes} onChange={set('notes')} /></label>
        <button disabled={ocupat}>{ocupat ? t('doc.se_incarca') : f.id ? t('tr.salveaza') : t('doc.incarca')}</button>
        {f.id && <button type="button" className="danger" onClick={() => { sterge(documents.find((x) => x.id === f.id)); inchide(); }}>{t('common.sterge')}</button>}
      </form>
      </Foaie>

      <div className="chips">
        {['toate', ...CATEGORII].map((k) => <button key={k} className={filtru === k ? 'on' : ''} onClick={() => setFiltru(k)}>{k === 'toate' ? t('doc.toate') : t('doc.cat.' + k)}</button>)}
      </div>
      <input type="search" className="cauta" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.cauta')} />
      {lista.length ? lista.map((d) => {
        const z = d.expires_on ? zile(d.expires_on) : null;
        const ton = z == null ? '' : z < 0 ? 'bad' : z <= (d.remind_days ?? 30) ? 'warn' : 'ok';
        return (
          <div key={d.id} className="doc">
            <button className="util" onClick={() => deschide(d)}>
              <span className="ico">{icon(d.file_path)}</span>
              <span className="info"><b>{d.title}</b>
                <small>{t('doc.cat.' + (d.category || 'altele'))}{d.expires_on ? ` · ${formatData(d.expires_on)}` : ''}</small>{ton && <span className={`tag ${ton}`}>{z < 0 ? t('doc.expirat', { n: zileTxt(-z) }) : t('doc.expira_in', { n: zileTxt(z) })}</span>}</span>
            </button>
            <div className="doc-act">
              <button className="ghost mini" onClick={() => editeaza(d)}>{t('common.modifica')}</button>
              <button className="ghost mini" onClick={() => sterge(d)}>{t('common.sterge')}</button>
            </div>
          </div>);
      }) : <Gol ic="📄" titlu={t('gol.documente.t')} text={t('gol.documente.d')} buton={t('gol.documente.b')} onClick={() => setArata(true)} />}
    </>
  );
}
