# LifeHub365
Banii, utilitățile, scadențele, actele și calendarul gospodăriei tale. Interfață 100% în română.

## Structură
- `app/` pagina principală, stilurile (`globals.css`), manifestul și paginile de eroare
- `components/` ecranele: `App` (structura și datele), `Acasa`, `Tranzactii` (+ scadențe), `Utilitati`, `Pagini` (obiective, recurente, import CSV, bugete, realizări, căutare), `Analize` (scor, prognoză, simulator, luna pe scurt), `Calendar`, `Documente`, `Rapoarte`, `Cont`, `Casa3D`, `Fundal`, `Stari` (logo, încărcare, efecte, notificări) și `Foaie` (ferestrele care urcă de jos)
- `lib/` `format` (formatări), `t` (texte), `ui` (pictograme, ajutoare), `analiza` (calcule, alerte, observații), `supabase`
- `locales/ro.js` toate textele din interfață
- `supabase/schema.sql` baza de date completă (pentru un proiect Supabase gol)
- `scripts/verifica-texte.mjs` verifică dacă lipsesc texte (`npm run verifica`)

## Pornire
1. Supabase → SQL Editor: rulează `supabase/schema.sql`.
2. Variabile de mediu (Vercel → Settings → Environment Variables): `NEXT_PUBLIC_SUPABASE_URL` și `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Local: `npm install`, apoi `npm run dev`.
