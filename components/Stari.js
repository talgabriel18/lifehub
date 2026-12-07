'use client';

// Stare goală prietenoasă, cu buton de acțiune
export default function Gol({ ic, titlu, text, buton, onClick }) {
  return (
    <div className="gol">
      <span className="gol-ic">{ic}</span>
      <b>{titlu}</b>
      <p>{text}</p>
      {buton && <button onClick={onClick}>{buton}</button>}
    </div>
  );
}

// Schelet de încărcare (în loc de text „Se încarcă…")
export function Schelet() {
  return (
    <div aria-busy="true">
      <div className="sk" style={{ height: 200, borderRadius: 30 }} />
      <div className="sk" style={{ height: 70, marginTop: 16 }} />
      <div className="sk" style={{ height: 120, marginTop: 16 }} />
      <div className="sk" style={{ height: 220, marginTop: 16 }} />
    </div>
  );
}
