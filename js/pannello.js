/* ==========================================================================
   PANNELLO — la gestione vera del catalogo
   Stessa interfaccia della demo, ma i dati vengono da Supabase e ogni
   modifica viene salvata. Se il progetto non e' ancora configurato la
   pagina lo dice invece di rompersi in silenzio.
   ========================================================================== */
import {
    CONFIGURATO, utenteCorrente, esci, entra, mandaResetPassword, impostaPassword,
    negozioDi, salvaNegozio, prodottiDi, aggiungiProdotto, salvaProdotto, eliminaProdotto,
    caricaFoto, eliminaFoto, urlFoto
} from "./sb.js";

// Supabase ripulisce l'indirizzo appena si collega, quindi il tipo di link va
// letto subito: "recovery" e "invite" portano alla scelta della password.
const TIPO_LINK = (() => {
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    return h.get("type") || new URLSearchParams(location.search).get("type") || "";
})();

const $ = (s, c) => (c || document).querySelector(s);
const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

const NOMI_TIPO = { singola: "Carta singola", bustina: "Bustina", display: "Display", box: "Box / ETB" };
// Due stati soli: in diretta non serve altro, e meno scelte = meno errori.
const STATI = [
    { val: "disponibile", et: "Disponibile" },
    { val: "terminato", et: "Terminato" }
];

const euro = (n) => Number(n).toLocaleString("it-IT",
    { style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 });

function codice(p) {
    if (p.tipo === "singola" && p.num) return p.nome.slice(0, 3).toUpperCase() + "-" + p.num.split("/")[0];
    return p.tipo.slice(0, 3).toUpperCase() + "-" + String(p.id).replace(/-/g, "").slice(-4).toUpperCase();
}

// I messaggi di Supabase arrivano in inglese e non aiutano chi li legge:
// traduciamo i due che capitano davvero.
function inItaliano(messaggio) {
    if (/duplicate key|already exists|negozi_slug/i.test(messaggio)) {
        return "Quell'indirizzo è già preso da un altro negozio: provane un altro.";
    }
    if (/slug_valido|violates check constraint/i.test(messaggio)) {
        return "Indirizzo non valido: usa da 3 a 40 caratteri tra minuscole, numeri e trattini.";
    }
    if (/rate limit/i.test(messaggio)) {
        return "Troppe mail richieste di fila: aspetta qualche minuto e riprova.";
    }
    if (/invalid login/i.test(messaggio)) {
        return "Email o password non corrette. Se non hai ancora una password, usa il link qui sotto.";
    }
    return messaggio;
}

function mostra(quale) {
    $$("[data-schermo]").forEach((s) => { s.hidden = s.getAttribute("data-schermo") !== quale; });
}

let tostoTimer;
function tosto(testo, errore) {
    const t = $("[data-tosto]");
    t.textContent = testo;
    t.classList.toggle("is-errore", Boolean(errore));
    t.classList.add("is-on");
    clearTimeout(tostoTimer);
    tostoTimer = setTimeout(() => t.classList.remove("is-on"), 2600);
}

/* ------------------------------------------------------------------ STATO */
let utente = null;
let negozio = null;
let PRODOTTI = [];
const filtro = { q: "", tipo: "tutti", disp: "tutti" };

/* ------------------------------------------------------------------ AVVIO */
async function avvia() {
    if (!CONFIGURATO) { mostra("spento"); return; }

    try {
        utente = await utenteCorrente();
    } catch (e) {
        mostra("spento");
        return;
    }

    if (!utente) { mostra("login"); return; }

    // Arrivato dal link di invito o di recupero: prima sceglie la password.
    if (TIPO_LINK === "recovery" || TIPO_LINK === "invite") { mostra("nuova-password"); return; }

    negozio = await negozioDi(utente.id);
    if (!negozio) {
        // Ha fatto login ma nessun negozio risulta suo: succede se il webhook
        // non e' andato a buon fine. Meglio dirlo che mostrare un pannello vuoto.
        mostra("login");
        $("[data-esito-login]").textContent =
            "Il tuo account esiste ma non ha ancora un catalogo collegato. Scrivici e lo attiviamo subito.";
        return;
    }

    mostraTestata();

    PRODOTTI = await prodottiDi(negozio.id);
    mostra("pannello");
    render();
}

/* ------------------------------------------------------------------ LOGIN */
$("[data-form-login]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const esito = $("[data-esito-login]");
    esito.textContent = "Controllo…";
    try {
        await entra($("#login-email").value.trim(), $("#login-password").value);
        esito.textContent = "";
        location.reload();
    } catch (err) {
        // Il messaggio di Supabase e' in inglese e non aiuta: lo traduciamo nel
        // caso che capita quasi sempre, cioe' credenziali sbagliate.
        esito.textContent = inItaliano(err.message);
    }
});

$("[data-scorda]").addEventListener("click", () => {
    $("#rec-email").value = $("#login-email").value.trim();
    mostra("recupero");
});

$("[data-torna-login]").addEventListener("click", () => mostra("login"));

$("[data-form-recupero]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const esito = $("[data-esito-recupero]");
    esito.textContent = "Invio in corso…";
    try {
        await mandaResetPassword($("#rec-email").value.trim(), location.origin + "/pannello");
        // Supabase risponde "ok" anche per indirizzi che non hanno un account:
        // e' voluto, per non rivelare chi e' registrato. Il testo non deve
        // promettere una mail che potrebbe non partire.
        esito.textContent = "Se quell'indirizzo ha un account, il link è in arrivo: controlla la posta, anche nello spam.";
    } catch (err) {
        esito.textContent = inItaliano(err.message);
    }
});

$("[data-form-password]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const esito = $("[data-esito-password]");
    const pw = $("#np-password").value;
    if (pw !== $("#np-password2").value) {
        esito.textContent = "Le due password non coincidono.";
        return;
    }
    esito.textContent = "Salvo…";
    try {
        await impostaPassword(pw);
        // Via il frammento del link, altrimenti al ricaricamento torna qui.
        history.replaceState(null, "", location.pathname);
        location.reload();
    } catch (err) {
        esito.textContent = "Non salvata: " + inItaliano(err.message);
    }
});

/* ------------------------------------------------------ IMPOSTAZIONI NEGOZIO */
function mostraTestata() {
    $("[data-sigla]").textContent = (negozio.nome || "?").slice(0, 1).toUpperCase();
    $("[data-indirizzo]").textContent = `${negozio.nome} · biolinkstudio.it/s/${negozio.slug}`;
    $("[data-link-vetrina]").href = `/s/${negozio.slug}`;
}

const sheetNegozio = $("[data-negozio]");
const campoSlug = $("#ng-slug");

function apriNegozio() {
    $("#ng-nome").value = negozio.nome || "";
    campoSlug.value = negozio.slug || "";
    $("#ng-handle").value = negozio.handle || "";
    $("#ng-bio").value = negozio.bio || "";
    $("#ng-live").value = negozio.orario_live || "";
    $("[data-esito-negozio]").textContent = "";
    anteprimaSlug();

    sheetNegozio.hidden = false;
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => sheetNegozio.classList.add("is-open"));
}

function chiudiNegozio() {
    sheetNegozio.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    setTimeout(() => { sheetNegozio.hidden = true; }, 240);
}

function anteprimaSlug() {
    $("[data-anteprima-slug]").textContent = "biolinkstudio.it/s/" + (campoSlug.value.trim() || "…");
}

campoSlug.addEventListener("input", () => {
    // Ripuliamo mentre scrive invece di rifiutare al salvataggio: cosi' vede
    // subito che forma avra' il suo indirizzo.
    campoSlug.value = campoSlug.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
    anteprimaSlug();
});

$("[data-apri-negozio]").addEventListener("click", apriNegozio);
sheetNegozio.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-chiudi-negozio") || e.target.closest("[data-chiudi-negozio]")) chiudiNegozio();
});

$("[data-form-negozio]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const esito = $("[data-esito-negozio]");
    const invia = $("[data-invia-negozio]");
    const slug = campoSlug.value.trim();

    if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) {
        esito.textContent = "Indirizzo non valido: da 3 a 40 caratteri, deve iniziare e finire con lettera o numero.";
        return;
    }

    const campi = {
        nome: $("#ng-nome").value.trim(),
        slug,
        handle: $("#ng-handle").value.trim() || null,
        bio: $("#ng-bio").value.trim() || null,
        orario_live: $("#ng-live").value.trim() || null
    };

    invia.disabled = true;
    esito.textContent = "Salvo…";
    try {
        await salvaNegozio(negozio.id, campi);
        const cambiato = campi.slug !== negozio.slug;
        Object.assign(negozio, campi);
        mostraTestata();
        chiudiNegozio();
        tosto(cambiato ? `Salvato: la vetrina ora è biolinkstudio.it/s/${campi.slug}` : "Negozio aggiornato");
    } catch (err) {
        esito.textContent = inItaliano(err.message);
    } finally {
        invia.disabled = false;
    }
});

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheetNegozio.hidden) chiudiNegozio();
});

/* --------------------------------------------------------------- RIEPILOGO */
function aggiornaNumeri() {
    const online = PRODOTTI.filter((p) => p.stato === "disponibile");
    $("[data-n-online]").textContent = online.length;
    $("[data-n-venduti]").textContent = PRODOTTI.filter((p) => p.stato === "terminato").length;
    $("[data-n-valore]").textContent = euro(online.reduce((s, p) => s + p.prezzo, 0));
}

/* ----------------------------------------------------------------- ELENCO */
const elenco = $("[data-elenco]");

function rigaHTML(p) {
    const src = urlFoto(p.foto);
    return `
    <li class="riga" data-riga="${p.id}">
      <div class="riga__foto">${src ? `<img src="${src}" alt="" loading="lazy">` : ""}</div>
      <div class="riga__testo">
        <h3>${p.nome}</h3>
        <p class="riga__meta">${NOMI_TIPO[p.tipo]} · ${p.lingua} · <span class="riga__cod">${codice(p)}</span></p>
      </div>
      <label class="riga__prezzo">
        <span class="sr">Prezzo di ${p.nome}</span>
        <input type="number" min="0" step="1" value="${p.prezzo}" data-prezzo inputmode="numeric">
        <b>€</b>
      </label>
      <div class="segm" data-stato role="group" aria-label="Stato di ${p.nome}">
        ${STATI.map((s) => `<button type="button" class="segm__b${p.stato === s.val ? " is-on" : ""}" data-val="${s.val}" aria-pressed="${p.stato === s.val}">${s.et}</button>`).join("")}
      </div>
      <button type="button" class="riga__m" data-modifica aria-label="Modifica ${p.nome}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10-10-4-4L4 16zM14.5 5.5l4 4"/></svg>
      </button>
      <button type="button" class="riga__x" data-elimina aria-label="Togli ${p.nome} dal catalogo">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13"/></svg>
      </button>
    </li>`;
}

function render() {
    const q = filtro.q.trim().toLowerCase();
    const lista = PRODOTTI.filter((p) => {
        if (filtro.tipo !== "tutti" && p.tipo !== filtro.tipo) return false;
        if (filtro.disp !== "tutti" && p.stato !== filtro.disp) return false;
        if (!q) return true;
        return `${p.nome} ${codice(p)} ${p.sotto || ""}`.toLowerCase().includes(q);
    });

    elenco.innerHTML = lista.map(rigaHTML).join("");
    // Le foto mancanti lasciano il riquadro con le iniziali.
    $$(".riga", elenco).forEach((riga) => {
        const p = lista.find((x) => String(x.id) === riga.getAttribute("data-riga"));
        const box = $(".riga__foto", riga);
        const img = $("img", box);
        if (!img) { segnaposto(box, p); return; }
        img.addEventListener("error", () => { img.remove(); segnaposto(box, p); }, { once: true });
    });

    $("[data-vuoto-admin]").hidden = lista.length > 0;
    aggiornaNumeri();
}

function segnaposto(box, p) {
    box.classList.add("is-fallback");
    box.setAttribute("data-sigla", (p && p.nome ? p.nome : "?").replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 2).toUpperCase() || "??");
}

const trova = (el) => {
    const riga = el.closest("[data-riga]");
    if (!riga) return null;
    return PRODOTTI.find((p) => String(p.id) === riga.getAttribute("data-riga")) || null;
};

/* ----------------------------------------------------------------- EVENTI */
elenco.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-stato] [data-val]");
    if (b) {
        const p = trova(b);
        if (!p) return;
        const prima = p.stato;
        p.stato = b.getAttribute("data-val");
        $$("[data-val]", b.parentElement).forEach((x) => {
            const on = x === b;
            x.classList.toggle("is-on", on);
            x.setAttribute("aria-pressed", String(on));
        });
        aggiornaNumeri();
        try {
            await salvaProdotto(p.id, { stato: p.stato });
            tosto(`${p.nome} → ${b.textContent.toLowerCase()}, aggiornato sulla vetrina`);
        } catch (err) {
            p.stato = prima;                       // il salvataggio e' fallito: torniamo indietro
            render();
            tosto("Non salvato: " + err.message, true);
        }
        return;
    }

    const m = e.target.closest("[data-modifica]");
    if (m) {
        const p = trova(m);
        if (p) apriModulo(p);
        return;
    }

    const x = e.target.closest("[data-elimina]");
    if (x) {
        const p = trova(x);
        if (!p) return;
        if (!confirm(`Togliere "${p.nome}" dal catalogo?`)) return;
        try {
            await eliminaProdotto(p.id);
            await eliminaFoto(p.foto);
            PRODOTTI = PRODOTTI.filter((y) => y.id !== p.id);
            render();
            tosto(`${p.nome} tolto dal catalogo`);
        } catch (err) {
            tosto("Non eliminato: " + err.message, true);
        }
    }
});

elenco.addEventListener("change", async (e) => {
    const inp = e.target.closest("[data-prezzo]");
    if (!inp) return;
    const p = trova(inp);
    if (!p) return;
    const v = parseInt(inp.value, 10);
    if (isNaN(v) || v < 0) { inp.value = p.prezzo; return; }
    const prima = p.prezzo;
    p.prezzo = v;
    aggiornaNumeri();
    try {
        await salvaProdotto(p.id, { prezzo: v });
        tosto(`Prezzo di ${p.nome} aggiornato a ${euro(v)}`);
    } catch (err) {
        p.prezzo = prima;
        inp.value = prima;
        aggiornaNumeri();
        tosto("Non salvato: " + err.message, true);
    }
});

const cerca = $("[data-cerca-admin]");
let timer;
cerca.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => { filtro.q = cerca.value; render(); }, 120);
});

// Stessa meccanica per le due righe di filtri: categoria e disponibilita'.
[["[data-tipi-admin]", "tipo"], ["[data-disp-admin]", "disp"]].forEach(([sel, chiave]) => {
    const riga = $(sel);
    if (!riga) return;
    riga.addEventListener("click", (e) => {
        const b = e.target.closest("[data-val]");
        if (!b) return;
        filtro[chiave] = b.getAttribute("data-val");
        $$("[data-val]", riga).forEach((x) => {
            const on = x === b;
            x.classList.toggle("is-on", on);
            x.setAttribute("aria-pressed", String(on));
        });
        render();
    });
});

$("[data-esci]").addEventListener("click", async () => {
    await esci();
    location.reload();
});

/* ---------------------------------------------------------- NUOVO PRODOTTO */
const sheet = $("[data-nuovo]");
const form = $("[data-form]");
const anteprima = $("[data-anteprima]");
const campoUrl = $("#np-foto-url");
const notaFoto = $("[data-nota-foto]");
let fileScelto = null;

// Un solo modulo per creare e per modificare: cambiano titolo, valori di
// partenza e cosa succede al salvataggio.
let inModifica = null;

function apriModulo(p) {
    inModifica = p || null;
    fileScelto = null;
    campoUrl.value = "";
    nota("");

    $("[data-titolo-modulo]").textContent = p ? "Modifica prodotto" : "Nuovo prodotto";
    $("[data-invia]").textContent = p ? "Salva modifiche" : "Metti online";

    $("#np-nome").value = p ? p.nome : "";
    $("#np-sotto").value = p && p.sotto ? p.sotto : "";
    $("#np-tipo").value = p ? p.tipo : "singola";
    $("#np-prezzo").value = p ? p.prezzo : "";
    $("#np-cond").value = p ? p.cond : "NM";
    $("#np-lingua").value = p ? p.lingua : "IT";
    $("#np-note").value = p && p.note ? p.note : "";
    $("#np-top").checked = Boolean(p && p.top);
    $("#np-foto").value = "";

    if (p && p.foto) mostraAnteprima(urlFoto(p.foto));
    else svuotaAnteprima();

    sheet.hidden = false;
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => sheet.classList.add("is-open"));
    $("#np-nome").focus();
}

function chiudiNuovo() {
    sheet.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    setTimeout(() => { sheet.hidden = true; }, 240);
}

$("[data-apri-nuovo]").addEventListener("click", () => apriModulo(null));
sheet.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-chiudi-nuovo") || e.target.closest("[data-chiudi-nuovo]")) chiudiNuovo();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) chiudiNuovo(); });

function mostraAnteprima(src) {
    anteprima.innerHTML = `<img src="${src}" alt="">`;
    anteprima.classList.add("is-piena");
}

function svuotaAnteprima() {
    anteprima.innerHTML = "Nessuna foto";
    anteprima.classList.remove("is-piena");
}

function nota(testo) {
    notaFoto.textContent = testo || "";
    notaFoto.hidden = !testo;
}

$("#np-foto").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    fileScelto = f;
    // La foto scattata vince sul link: e' il gesto piu' recente.
    campoUrl.value = "";
    nota("");
    mostraAnteprima(URL.createObjectURL(f));
});

campoUrl.addEventListener("input", () => {
    const v = campoUrl.value.trim();
    if (!v) { if (!fileScelto) svuotaAnteprima(); nota(""); return; }
    if (!/^https?:\/\//i.test(v)) {
        nota("Il link deve iniziare con http:// o https://");
        return;
    }
    // Incollare un link annulla la foto scelta dal telefono, altrimenti non si
    // capirebbe quale delle due finisce sulla vetrina.
    fileScelto = null;
    $("#np-foto").value = "";
    nota("");
    mostraAnteprima(v);
});

form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const invia = $("[data-invia]");
    const nome = $("#np-nome").value.trim();
    const prezzo = parseInt($("#np-prezzo").value, 10);
    if (!nome || isNaN(prezzo)) return;

    const etichetta = invia.textContent;
    invia.disabled = true;
    invia.textContent = "Salvo…";
    try {
        // Due modi per la foto: file caricato sul nostro archivio, oppure un
        // link a un'immagine gia' online (salvato cosi' com'e').
        let foto;
        if (fileScelto) foto = await caricaFoto(fileScelto, utente.id);
        else {
            const link = campoUrl.value.trim();
            if (link && /^https?:\/\//i.test(link)) foto = link;
        }

        const campi = {
            tipo: $("#np-tipo").value,
            nome,
            sotto: $("#np-sotto").value.trim() || null,
            lingua: $("#np-lingua").value,
            cond: $("#np-cond").value,
            prezzo,
            note: $("#np-note").value.trim() || null,
            top: $("#np-top").checked
        };
        // Se non e' stata scelta una foto nuova, quella vecchia resta dov'e'.
        if (foto !== undefined) campi.foto = foto;

        if (inModifica) {
            await salvaProdotto(inModifica.id, campi);
            Object.assign(inModifica, campi);
            tosto(`${nome} aggiornato`);
        } else {
            const nuovo = await aggiungiProdotto(Object.assign({
                negozio: negozio.id,
                stato: "disponibile"
            }, campi));
            PRODOTTI.unshift(nuovo);
            tosto(`${nome} è online sulla tua vetrina`);
        }

        form.reset();
        fileScelto = null;
        campoUrl.value = "";
        svuotaAnteprima();
        nota("");
        chiudiNuovo();
        render();
    } catch (err) {
        tosto("Non salvato: " + err.message, true);
    } finally {
        invia.disabled = false;
        invia.textContent = etichetta;
    }
});

avvia();
