-- ===========================================================================
-- BIOLINK STUDIO — catalogo per venditori in live
-- Schema, permessi e archivio foto. Da eseguire nel SQL Editor di Supabase.
-- Eseguibile piu' volte senza rompere niente.
-- ===========================================================================

-- --------------------------------------------------------------- NEGOZI ---
-- Un negozio per venditore. Lo slug e' l'indirizzo pubblico:
-- shop.biolinkstudio.it/<slug>
create table if not exists public.negozi (
    id            uuid primary key default gen_random_uuid(),
    proprietario  uuid not null references auth.users(id) on delete cascade,
    slug          text not null unique,
    nome          text not null,
    handle        text,
    bio           text,
    orario_live   text,
    piano         text not null default 'starter',   -- starter | curato
    attivo        boolean not null default true,
    creato        timestamptz not null default now(),

    -- Lo slug finisce nell'URL: solo minuscole, numeri e trattini.
    constraint slug_valido check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$')
);

-- Un venditore, un negozio: evita cataloghi orfani creati per sbaglio.
create unique index if not exists negozi_proprietario_unico
    on public.negozi (proprietario);

-- ------------------------------------------------------------- PRODOTTI ---
create table if not exists public.prodotti (
    id        uuid primary key default gen_random_uuid(),
    negozio   uuid not null references public.negozi(id) on delete cascade,
    tipo      text not null default 'singola',       -- singola | bustina | display | box
    nome      text not null,
    sotto     text,
    num       text,                                   -- numero di carta, solo per le singole
    rarita    text,
    lingua    text not null default 'IT',
    cond      text not null default 'NM',
    prezzo    integer not null default 0 check (prezzo >= 0),
    stato     text not null default 'disponibile',    -- disponibile | terminato
    top       boolean not null default false,
    note      text,
    foto      text,                                   -- percorso dentro il bucket
    ordine    integer not null default 0,
    creato    timestamptz not null default now(),

    constraint tipo_valido check (tipo in ('singola', 'bustina', 'display', 'box')),
    constraint stato_valido check (stato in ('disponibile', 'terminato'))
);

create index if not exists prodotti_per_negozio on public.prodotti (negozio, creato desc);

-- ------------------------------------------------------------ ATTIVAZIONI --
-- Traccia degli ordini SellAuth gia' lavorati: se il webhook viene rimandato
-- (succede) non deve creare due account allo stesso cliente.
create table if not exists public.attivazioni (
    ordine_id   text primary key,
    email       text not null,
    piano       text not null default 'starter',
    utente      uuid references auth.users(id) on delete set null,
    esito       text not null default 'creato',       -- creato | errore
    dettaglio   text,
    creato      timestamptz not null default now()
);

-- ================================================================ RLS =====
-- Da qui in poi: chi puo' leggere e scrivere cosa. E' la parte che tiene
-- separati i cataloghi dei clienti, va letta con attenzione.

alter table public.negozi      enable row level security;
alter table public.prodotti    enable row level security;
alter table public.attivazioni enable row level security;

-- --- NEGOZI ---
-- Chiunque puo' vedere un negozio attivo: e' una vetrina pubblica.
drop policy if exists "negozi visibili a tutti" on public.negozi;
create policy "negozi visibili a tutti"
    on public.negozi for select
    using (attivo = true or proprietario = auth.uid());

-- Il venditore modifica solo il proprio.
drop policy if exists "negozio modificabile dal proprietario" on public.negozi;
create policy "negozio modificabile dal proprietario"
    on public.negozi for update
    using (proprietario = auth.uid())
    with check (proprietario = auth.uid());

-- La creazione passa dal webhook (service role), non dal browser.
drop policy if exists "negozio creabile dal proprietario" on public.negozi;
create policy "negozio creabile dal proprietario"
    on public.negozi for insert
    with check (proprietario = auth.uid());

-- --- PRODOTTI ---
-- Il pubblico vede i prodotti dei negozi attivi.
drop policy if exists "prodotti visibili a tutti" on public.prodotti;
create policy "prodotti visibili a tutti"
    on public.prodotti for select
    using (
        exists (
            select 1 from public.negozi n
            where n.id = prodotti.negozio
              and (n.attivo = true or n.proprietario = auth.uid())
        )
    );

-- Scrittura: solo sul proprio negozio. Il controllo sta sia in `using`
-- (riga esistente) sia in `with check` (riga nuova o modificata), altrimenti
-- si potrebbe spostare un prodotto nel negozio di un altro.
drop policy if exists "prodotti gestiti dal proprietario" on public.prodotti;
create policy "prodotti gestiti dal proprietario"
    on public.prodotti for all
    using (
        exists (
            select 1 from public.negozi n
            where n.id = prodotti.negozio and n.proprietario = auth.uid()
        )
    )
    with check (
        exists (
            select 1 from public.negozi n
            where n.id = prodotti.negozio and n.proprietario = auth.uid()
        )
    );

-- --- ATTIVAZIONI ---
-- Nessuna policy: ci accede solo il webhook con la chiave service role,
-- che salta le RLS. Dal browser resta invisibile.

-- ============================================================== STORAGE ====
-- Bucket pubblico per le foto dei prodotti. Le foto si vedono senza login
-- (sono su una vetrina), ma le carica solo il proprietario.
insert into storage.buckets (id, name, public)
values ('foto-prodotti', 'foto-prodotti', true)
on conflict (id) do nothing;

-- Ogni venditore scrive dentro una cartella che porta il suo id utente:
-- foto-prodotti/<uid>/<file>. Il primo pezzo del percorso e' il lucchetto.
drop policy if exists "foto leggibili da tutti" on storage.objects;
create policy "foto leggibili da tutti"
    on storage.objects for select
    using (bucket_id = 'foto-prodotti');

drop policy if exists "foto caricate dal proprietario" on storage.objects;
create policy "foto caricate dal proprietario"
    on storage.objects for insert
    with check (
        bucket_id = 'foto-prodotti'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

drop policy if exists "foto eliminabili dal proprietario" on storage.objects;
create policy "foto eliminabili dal proprietario"
    on storage.objects for delete
    using (
        bucket_id = 'foto-prodotti'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

drop policy if exists "foto sostituibili dal proprietario" on storage.objects;
create policy "foto sostituibili dal proprietario"
    on storage.objects for update
    using (
        bucket_id = 'foto-prodotti'
        and (storage.foldername(name))[1] = auth.uid()::text
    );
