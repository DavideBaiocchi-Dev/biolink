/* ===========================================================================
   Webhook SellAuth → creazione dell'account
   Arriva un ordine pagato, nasce l'utente e il suo negozio vuoto, e il
   cliente riceve per email il link per entrare.

   Collegato come "Dynamic Delivery URL" sul prodotto SellAuth: quel campo
   accetta solo un indirizzo, senza intestazioni, quindi la parola d'ordine
   viaggia anche come parametro `?s=` oltre che come header.
   Variabili richieste (Project Settings → Edge Functions → Secrets):
     SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SELLAUTH_WEBHOOK_SECRET, SITO_URL
   =========================================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SEGRETO = Deno.env.get("SELLAUTH_WEBHOOK_SECRET") ?? "";
const SITO = Deno.env.get("SITO_URL") ?? "https://biolinkstudio.it";

// Le varianti vendute sulla pagina TCG.
const PIANI: Record<string, string> = {
  "1409723": "starter", // 30€ — fai da te
  "1409724": "curato",  // 150€ — lo faccio io per te
};

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function risposta(stato: number, corpo: Record<string, unknown>) {
  return new Response(JSON.stringify(corpo), {
    status: stato,
    headers: { "content-type": "application/json" },
  });
}

/** Slug di partenza ricavato dall'email, poi reso unico con un suffisso. */
async function slugLibero(base: string): Promise<string> {
  let radice = base
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  if (radice.length < 3) radice = "negozio-" + radice;

  for (let i = 0; i < 40; i++) {
    const tentativo = i === 0 ? radice : `${radice}-${i + 1}`;
    const { data } = await admin
      .from("negozi").select("id").eq("slug", tentativo).maybeSingle();
    if (!data) return tentativo;
  }
  return `${radice}-${crypto.randomUUID().slice(0, 6)}`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return risposta(405, { errore: "solo POST" });

  // Senza questo controllo chiunque, indovinando l'indirizzo, potrebbe farsi
  // creare un catalogo gratis. SellAuth non manda intestazioni: accettiamo la
  // parola d'ordine anche dal parametro `s` dell'indirizzo.
  const chiave = new URL(req.url).searchParams.get("s") ??
    req.headers.get("x-webhook-secret");
  if (!SEGRETO || chiave !== SEGRETO) {
    return risposta(401, { errore: "non autorizzato" });
  }

  let corpo: any;
  try {
    corpo = await req.json();
  } catch {
    return risposta(400, { errore: "corpo non leggibile" });
  }

  const ordineId = String(
    corpo?.invoice_id ?? corpo?.order_id ?? corpo?.id ?? "",
  );
  const email = String(corpo?.email ?? corpo?.customer_email ?? "")
    .trim().toLowerCase();
  const variante = String(
    corpo?.variant_id ?? corpo?.cart?.[0]?.variantId ?? "",
  );
  const pagato = corpo?.status ? String(corpo.status).toLowerCase() : "completed";

  if (!ordineId || !email) return risposta(400, { errore: "ordine o email mancanti" });
  if (!["completed", "paid", "success"].includes(pagato)) {
    return risposta(200, { saltato: `stato ordine: ${pagato}` });
  }

  // SellAuth puo' rimandare lo stesso evento piu' volte: se l'ordine e' gia'
  // stato lavorato usciamo subito, senza creare un secondo account.
  const { data: gia } = await admin
    .from("attivazioni").select("ordine_id").eq("ordine_id", ordineId).maybeSingle();
  if (gia) return risposta(200, { gia_attivato: ordineId });

  const piano = PIANI[variante] ?? "starter";

  try {
    // 1) utente — se esiste gia' con quella email riusiamo il suo account
    let utenteId: string | null = null;
    const { data: creato, error: erroreCrea } = await admin.auth.admin
      .createUser({ email, email_confirm: true });

    if (creato?.user) {
      utenteId = creato.user.id;
    } else if (erroreCrea) {
      const { data: elenco } = await admin.auth.admin.listUsers();
      utenteId = elenco?.users.find((u) => u.email === email)?.id ?? null;
      if (!utenteId) throw erroreCrea;
    }

    // 2) negozio — solo se quell'utente non ne ha gia' uno
    const { data: negozioEsistente } = await admin
      .from("negozi").select("id, slug").eq("proprietario", utenteId).maybeSingle();

    let slug = negozioEsistente?.slug ?? null;
    if (!negozioEsistente) {
      slug = await slugLibero(email.split("@")[0]);
      const { error: erroreNegozio } = await admin.from("negozi").insert({
        proprietario: utenteId,
        slug,
        nome: "Il mio catalogo",
        piano,
        attivo: true,
      });
      if (erroreNegozio) throw erroreNegozio;
    }

    // 3) invito — il cliente entra dal link, senza password da inventare
    const { error: erroreInvito } = await admin.auth.admin.inviteUserByEmail(
      email,
      { redirectTo: `${SITO}/pannello` },
    );
    // Se l'invito non parte l'account c'e' comunque: lo segnaliamo e basta,
    // il link si puo' rimandare a mano dal pannello di Supabase.
    const dettaglio = erroreInvito ? `invito non inviato: ${erroreInvito.message}` : null;

    await admin.from("attivazioni").insert({
      ordine_id: ordineId,
      email,
      piano,
      utente: utenteId,
      esito: "creato",
      dettaglio,
    });

    // Questo testo e' cio' che SellAuth mostra al cliente come "prodotto
    // consegnato": deve spiegargli cosa fare adesso.
    return new Response(
      "Il tuo catalogo e' pronto.\n\n" +
      `Indirizzo pubblico: ${SITO}/s/${slug}\n\n` +
      "Ti abbiamo mandato una email da BioLink Studio con il link per entrare " +
      "nel pannello e scegliere la password. Controlla anche nello spam.\n\n" +
      `Pannello: ${SITO}/pannello`,
      { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  } catch (e) {
    const messaggio = e instanceof Error ? e.message : String(e);
    // Registriamo il fallimento: un cliente che ha pagato e non ha ricevuto
    // niente deve essere rintracciabile senza frugare nei log.
    await admin.from("attivazioni").insert({
      ordine_id: ordineId,
      email,
      piano,
      esito: "errore",
      dettaglio: messaggio,
    });
    return risposta(500, { errore: messaggio });
  }
});
