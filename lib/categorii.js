// Ghicește categoria unei cheltuieli după cuvinte uzuale (reguli simple, fără AI).
export const REGULI = [
  ['Alimente', /(cafea|mega|kaufland|lidl|carrefour|profi|penny|auchan|piata|piață|paine|pâine|mancare|mâncare|restaurant|pranz|prânz|cina|cină|pizza|glovo|tazz|supermarket|burger|kfc|mic dejun|patiserie|dulciuri|dedeman food|cora)/i],
  ['Transport', /(benzina|benzină|motorina|motorină|uber|bolt|taxi|metrou|autobuz|bilet tren|parcare|rca|itp|vigneta|vinietă|combustibil|cfr|omv|petrom|mol |rompetrol)/i],
  ['Locuință', /(chirie|intretinere|întreținere|rata|rată|asociatie|asociație|mobila|mobilă|dedeman|ikea|leroy)/i],
  ['Utilități', /(curent|gaze|apa |apă|internet|telefon|digi|enel|engie|vodafone|orange|telekom|factura|factură|salubritate|e-on|eon|hidroelectrica)/i],
  ['Sănătate', /(farmacie|doctor|medic|dentist|analize|medicamente|spital|clinica|clinică|catena|sensiblu|helpnet|dr\.? max)/i],
  ['Abonamente', /(netflix|spotify|hbo|youtube|abonament|disney|apple|icloud|google one|prime)/i],
  ['Distracție', /(cinema|film|concert|bar |club|teatru|joc|excursie|vacanta|vacanță|cadou|booking|airbnb)/i],
  ['Haine', /(haine|zara|pantofi|adidasi|adidași|geaca|geacă|rochie|incaltaminte|încălțăminte|h&m|answear|decathlon)/i],
  ['Educație', /(curs|cursuri|scoala|școala|carte|carti|cărți|meditatii|meditații|taxa scolara|udemy)/i],
];

export function ghiceste(text, venit = false) {
  if (venit) return /salariu|salary/i.test(text) ? 'Salariu' : 'Alte venituri';
  const g = REGULI.find(([, rx]) => rx.test(text + ' '));
  return g ? g[0] : 'Altele';
}
