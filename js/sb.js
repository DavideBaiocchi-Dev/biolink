/* ==========================================================================
   Collegamento a Supabase
   Un solo punto in cui vivono chiave e indirizzo del progetto, piu' le
   funzioni che vetrina e pannello usano per leggere e scrivere.

   La chiave "anon" e' pubblica per progetto: sta nel browser di chiunque e
   va bene cosi'. Quello che protegge i dati sono le policy RLS in
   supabase/schema.sql, non la segretezza di questa stringa. La chiave
   service role, invece, non deve MAI comparire qui: sta solo nel webhook.
   ========================================================================== */

export const CONFIG = {
    url: "https://qketmygtzndvijrxdwmt.supabase.co",
    // Chiave "publishable": e' pubblica per definizione, sta nel browser di
    // chiunque visiti il sito. A proteggere i dati sono le policy RLS.
    chiave: "sb_publishable_mDWq6UbT3tOLjvN8LDjzlg_k1TiBOkH"
};

export const CONFIGURATO = Boolean(CONFIG.url && CONFIG.chiave);

let _client = null;

export async function client() {
    if (_client) return _client;
    if (!CONFIGURATO) throw new Error("Supabase non configurato: compila CONFIG in js/sb.js");
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    _client = createClient(CONFIG.url, CONFIG.chiave);
    return _client;
}

/* ------------------------------------------------------------------ FOTO */
const BUCKET = "foto-prodotti";

/** Dal percorso salvato nel database all'indirizzo pubblico dell'immagine. */
export function urlFoto(percorso) {
    if (!percorso) return "";
    if (/^https?:\/\//.test(percorso)) return percorso;   // gia' un indirizzo intero
    return `${CONFIG.url}/storage/v1/object/public/${BUCKET}/${percorso}`;
}

/** Carica una foto nella cartella dell'utente e restituisce il percorso. */
export async function caricaFoto(file, utenteId) {
    const sb = await client();
    const estensione = (file.name.split(".").pop() || "jpg").toLowerCase();
    // La cartella col proprio id e' cio' che la policy dello storage controlla.
    const percorso = `${utenteId}/${crypto.randomUUID()}.${estensione}`;
    const { error } = await sb.storage.from(BUCKET).upload(percorso, file, {
        cacheControl: "31536000",
        upsert: false
    });
    if (error) throw error;
    return percorso;
}

export async function eliminaFoto(percorso) {
    if (!percorso || /^https?:\/\//.test(percorso)) return;
    const sb = await client();
    await sb.storage.from(BUCKET).remove([percorso]);
}

/* ---------------------------------------------------------------- SESSIONE */
export async function utenteCorrente() {
    const sb = await client();
    const { data } = await sb.auth.getUser();
    return data && data.user ? data.user : null;
}

export async function esci() {
    const sb = await client();
    await sb.auth.signOut();
}

/** Accesso normale: email e password. */
export async function entra(email, password) {
    const sb = await client();
    const { error } = await sb.auth.signInWithPassword({ email: email, password: password });
    if (error) throw error;
}

/**
 * Manda il link per impostare o recuperare la password. Serve sia al primo
 * accesso (chi ha appena comprato non ha ancora scelto una password) sia a
 * chi l'ha dimenticata.
 */
export async function mandaResetPassword(email, ritorno) {
    const sb = await client();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: ritorno });
    if (error) throw error;
}

/** Scrive la nuova password sull'utente gia' entrato dal link. */
export async function impostaPassword(password) {
    const sb = await client();
    const { error } = await sb.auth.updateUser({ password: password });
    if (error) throw error;
}

/* ----------------------------------------------------------------- NEGOZIO */
export async function negozioDi(utenteId) {
    const sb = await client();
    const { data, error } = await sb.from("negozi")
        .select("*").eq("proprietario", utenteId).maybeSingle();
    if (error) throw error;
    return data;
}

export async function negozioPerSlug(slug) {
    const sb = await client();
    const { data, error } = await sb.from("negozi")
        .select("*").eq("slug", slug).eq("attivo", true).maybeSingle();
    if (error) throw error;
    return data;
}

export async function salvaNegozio(id, campi) {
    const sb = await client();
    const { error } = await sb.from("negozi").update(campi).eq("id", id);
    if (error) throw error;
}

/* ---------------------------------------------------------------- PRODOTTI */
export async function prodottiDi(negozioId) {
    const sb = await client();
    const { data, error } = await sb.from("prodotti")
        .select("*").eq("negozio", negozioId).order("creato", { ascending: false });
    if (error) throw error;
    return data || [];
}

export async function aggiungiProdotto(campi) {
    const sb = await client();
    const { data, error } = await sb.from("prodotti").insert(campi).select().single();
    if (error) throw error;
    return data;
}

export async function salvaProdotto(id, campi) {
    const sb = await client();
    const { error } = await sb.from("prodotti").update(campi).eq("id", id);
    if (error) throw error;
}

export async function eliminaProdotto(id) {
    const sb = await client();
    const { error } = await sb.from("prodotti").delete().eq("id", id);
    if (error) throw error;
}
