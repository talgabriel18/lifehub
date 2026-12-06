'use client';
import { t } from '@/lib/t';

export function ListaAlerte({ lista, deschide, faGata }) {
  return lista.map((a) => (
    <div key={a.id} className={`al ${a.ton}`}>
      <div><b>{a.titlu}</b><p>{a.text}</p></div>
      <div className="acts">
        {a.tab && <button className="mini" onClick={() => deschide(a)}>{t('memento.deschide')}</button>}
        {a.gata && <button className="ghost mini" onClick={() => faGata(a.gata)}>{t('memento.gata')}</button>}
      </div>
    </div>));
}

export default function Notificari({ lista, inchide, deschide, faGata }) {
  return (
    <div className="sheet" onClick={inchide}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h"><h2>{t('alerte.titlu')}</h2><button className="ghost mini" onClick={inchide}>{t('common.inchide')}</button></div>
        {lista.length ? <ListaAlerte lista={lista} deschide={deschide} faGata={faGata} /> : <p className="muted">{t('alerte.nimic')}</p>}
      </div>
    </div>
  );
}
