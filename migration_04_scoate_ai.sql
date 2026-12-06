-- LifeHub365 · Migrare 04: șterge tabelele pentru asistentul AI (nu mai sunt folosite).
-- Rulează o singură dată în SQL Editor. Dacă tabelele nu există, nu se întâmplă nimic.
drop table if exists public.ai_messages;
drop table if exists public.ai_conversations;
