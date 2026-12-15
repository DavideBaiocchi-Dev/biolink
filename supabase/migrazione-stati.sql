-- ===========================================================================
-- MIGRAZIONE — da tre stati a due
-- Prima: disponibile | riservato | venduto
-- Ora:   disponibile | terminato
-- "Riservato" costringeva a decidere una sfumatura che in live non serve, e
-- "venduto" non copriva i sigillati finiti senza essere stati venduti li'.
-- Da eseguire una volta sola nel SQL Editor di Supabase.
-- ===========================================================================

-- Il vincolo va tolto prima, altrimenti blocca l'aggiornamento delle righe.
alter table public.prodotti drop constraint if exists stato_valido;

update public.prodotti
   set stato = 'terminato'
 where stato in ('venduto', 'riservato');

alter table public.prodotti
    add constraint stato_valido check (stato in ('disponibile', 'terminato'));

alter table public.prodotti alter column stato set default 'disponibile';
