'use client';
import { t } from '@/lib/t';
import Foaie from './Foaie';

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
    <Foaie deschis titlu={t('alerte.titlu')} inchide={inchide}>
      {lista.length ? <ListaAlerte lista={lista} deschide={deschide} faGata={faGata} /> : <p className="muted">{t('alerte.nimic')}</p>}
    </Foaie>
  );
}
