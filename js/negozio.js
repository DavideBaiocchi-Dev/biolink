/* ==========================================================================
   VETRINA PUBBLICA — /s/<slug>
   Stessa pagina della demo, ma i prodotti arrivano dal database. Nessun
   login: chi arriva dalla live deve solo guardare.
   ========================================================================== */
import { CONFIGURATO, negozioPerSlug, prodottiDi, urlFoto } from "./sb.js";

const $ = (s, c) => (c || document).querySelector(s);
const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

const NOMI_TIPO = { singola: "Carta singola", bustina: "Bustina", display: "Display", box: "Box / ETB" };
const ETICHETTE_COND = {
    "NM": "Near Mint", "EX": "Excellent", "GD": "Good",
    "PSA 8": "Gradata PSA 8", "PSA 9": "Gradata PSA 9", "Sigillato": "Sigillato di fabbrica"
};

const euro = (n) => Number(n).toLocaleString("it-IT",
    { style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 });

function codice(p) {
    if (p.tipo === "singola" && p.num) return p.nome.slice(0, 3).toUpperCase() + "-" + p.num.split("/")[0];
    return p.tipo.slice(0, 3).toUpperCase() + "-" + String(p.id).replace(/-/g, "").slice(-4).toUpperCase();
}

/** Lo slug e' l'ultimo pezzo del percorso: /s/vault151 → vault151 */
function slugDaUrl() {
    const pezzi = location.pathname.split("/").filter(Boolean);
    return pezzi[pezzi.length - 1] || "";
}

function segnaposto(box, p) {
    if (!box || box.classList.contains("is-fallback")) return;
    box.classList.add("is-fallback");
    box.setAttribute("data-sigla", (p.nome || "?").replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 2).toUpperCase() || "??");
}

function montaFoto(img, p) {
    if (!img) return;
    if (!img.getAttribute("src")) { segnaposto(img.parentElement, p); img.remove(); return; }
    img.addEventListener("error", () => { const b = img.parentElement; img.remove(); segnaposto(b, p); }, { once: true });
}

/* ------------------------------------------------------------------ STATO */
let PRODOTTI = [];
const stato = { q: "", tipo: "tutti", lingua: "tutte", cond: "tutte", disp: "tutti", ordine: "evidenza" };

function filtra() {
    const q = stato.q.trim().toLowerCase();
    const out = PRODOTTI.filter((p) => {
        if (stato.tipo !== "tutti" && p.tipo !== stato.tipo) return false;
        if (stato.lingua !== "tutte" && p.lingua !== stato.lingua) return false;
        if (stato.cond !== "tutte" && p.cond !== stato.cond) return false;
        if (stato.disp === "disponibili" && p.stato !== "disponibile") return false;
        if (stato.disp === "terminati" && p.stato !== "terminato") return false;
        if (!q) return true;
        return [p.nome, p.num || "", p.sotto || "", p.rarita || "", NOMI_TIPO[p.tipo], codice(p)]
            .join(" ").toLowerCase().includes(q);
    });

    if (stato.ordine === "prezzo-asc") out.sort((a, b) => a.prezzo - b.prezzo);
    else if (stato.ordine === "prezzo-desc") out.sort((a, b) => b.prezzo - a.prezzo);
    else out.sort((a, b) => (b.top === true) - (a.top === true));
    return out;
}

function attivi() {
    let n = 0;
    if (stato.lingua !== "tutte") n++;
    if (stato.cond !== "tutte") n++;
    if (stato.disp !== "tutti") n++;
    if (stato.ordine !== "evidenza") n++;
    return n;
}

/* ----------------------------------------------------------------- RENDER */
const griglia = $("[data-griglia]");
const vuoto = $("[data-vuoto]");
const contatore = $("[data-contatore]");
const conta = $("[data-conta-filtri]");

function schedaHTML(p) {
    const terminato = p.stato === "terminato";
    const badge = terminato ? '<span class="scheda__stato scheda__stato--terminato">Terminato</span>'
        : p.top ? '<span class="scheda__stato scheda__stato--top">Pezzo forte</span>' : "";
    const src = urlFoto(p.foto);

    return `
    <article class="scheda${terminato ? " is-terminato" : ""}${p.tipo !== "singola" ? " is-sigillato" : ""}"
             data-prod="${p.id}" tabindex="0" role="button" aria-label="${p.nome}, ${euro(p.prezzo)}">
      <div class="scheda__foto">
        <img src="${src}" alt="${p.nome}" loading="lazy" decoding="async">
        ${badge}
        <span class="scheda__tipo">${NOMI_TIPO[p.tipo]}</span>
      </div>
      <div class="scheda__info">
        <h3>${p.nome}</h3>
        <p class="scheda__meta">${p.sotto || NOMI_TIPO[p.tipo]}${p.num ? " · " + p.num : ""} · ${p.lingua}</p>
        <div class="scheda__riga">
          <span class="pill">${p.cond}</span>
          <b class="scheda__prezzo">${euro(p.prezzo)}</b>
        </div>
      </div>
    </article>`;
}

function render() {
    const lista = filtra();
    griglia.innerHTML = lista.map(schedaHTML).join("");
    $$("img", griglia).forEach((img, i) => montaFoto(img, lista[i]));

    vuoto.hidden = lista.length > 0;
    const disp = lista.filter((p) => p.stato === "disponibile").length;
    contatore.textContent = `${lista.length} ${lista.length === 1 ? "prodotto" : "prodotti"} · ${disp} disponibili`;

    const n = attivi();
    conta.textContent = n ? String(n) : "";
    conta.hidden = !n;
}

/* --------------------------------------------------------------- DETTAGLIO */
const modale = $("[data-modale]");
const modaleCorpo = $("[data-modale-corpo]");
let ultimoFocus = null;

function apriDettaglio(id) {
    const p = PRODOTTI.find((x) => String(x.id) === String(id));
    if (!p) return;
    const terminato = p.stato === "terminato";
    const src = urlFoto(p.foto);

    modaleCorpo.innerHTML = `
    <div class="dett__foto${p.tipo !== "singola" ? " dett__foto--sigillato" : ""}">
      <img src="${src}" alt="${p.nome}">
    </div>
    <div class="dett__testo">
      <span class="dett__codice">${NOMI_TIPO[p.tipo]} · ${codice(p)}</span>
      <h2>${p.nome}</h2>
      <p class="dett__meta">${p.sotto || NOMI_TIPO[p.tipo]}${p.num ? " · " + p.num : ""}${p.rarita ? " · " + p.rarita : ""} · ${p.lingua}</p>
      <div class="dett__prezzo"><b>${euro(p.prezzo)}</b><span>${terminato ? "Non più disponibile" : "chiedilo in diretta"}</span></div>
      <dl class="dett__specs">
        <div><dt>Condizione</dt><dd>${ETICHETTE_COND[p.cond] || p.cond}</dd></div>
        <div><dt>Lingua</dt><dd>${p.lingua}</dd></div>
        <div><dt>Tipo</dt><dd>${NOMI_TIPO[p.tipo]}</dd></div>
        <div><dt>Stato</dt><dd>${p.stato.charAt(0).toUpperCase() + p.stato.slice(1)}</dd></div>
      </dl>
      ${p.note ? `<p class="dett__note">${p.note}</p>` : ""}
      <div class="dett__live${terminato ? " is-off" : ""}">
        ${terminato
            ? '<span class="dett__live-label">Non più disponibile</span><p class="dett__live-testo">Questo pezzo è terminato.</p>'
            : `<span class="dett__live-label">Come si prende</span><p class="dett__live-testo">Scrivi <b>${codice(p)}</b> nella chat della live: lo cerco subito e te lo mostro in diretta.</p>`}
      </div>
    </div>`;

    montaFoto($("img", modaleCorpo), p);

    ultimoFocus = document.activeElement;
    modale.hidden = false;
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => modale.classList.add("is-open"));
    const chiudi = $("[data-chiudi]", modale);
    if (chiudi) chiudi.focus();
}

function chiudiDettaglio() {
    modale.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    setTimeout(() => { modale.hidden = true; modaleCorpo.innerHTML = ""; }, 220);
    if (ultimoFocus) ultimoFocus.focus();
}

/* ----------------------------------------------------------------- EVENTI */
griglia.addEventListener("click", (e) => {
    const s = e.target.closest("[data-prod]");
    if (s) apriDettaglio(s.getAttribute("data-prod"));
});
griglia.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const s = e.target.closest("[data-prod]");
    if (!s) return;
    e.preventDefault();
    apriDettaglio(s.getAttribute("data-prod"));
});
modale.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-chiudi") || e.target.closest("[data-chiudi]")) chiudiDettaglio();
});

const pannello = $("[data-pannello]");
$("[data-apri-filtri]").addEventListener("click", () => {
    pannello.hidden = false;
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => pannello.classList.add("is-open"));
});
function chiudiPannello() {
    pannello.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    setTimeout(() => { pannello.hidden = true; }, 240);
}
pannello.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-chiudi-pannello") || e.target.closest("[data-chiudi-pannello]")) chiudiPannello();
});
document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!modale.hidden) chiudiDettaglio();
    else if (!pannello.hidden) chiudiPannello();
});

const ricerca = $("[data-ricerca]");
let timer;
ricerca.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => { stato.q = ricerca.value; render(); }, 120);
});

function sincronizza(chiave) {
    $$(`[data-filtro="${chiave}"]`).forEach((g) => {
        $$("[data-val]", g).forEach((b) => {
            const on = b.getAttribute("data-val") === stato[chiave];
            b.classList.toggle("is-on", on);
            b.setAttribute("aria-pressed", String(on));
        });
    });
}

$$("[data-filtro]").forEach((gruppo) => {
    const chiave = gruppo.getAttribute("data-filtro");
    gruppo.addEventListener("click", (e) => {
        const b = e.target.closest("[data-val]");
        if (!b) return;
        stato[chiave] = b.getAttribute("data-val");
        sincronizza(chiave);
        render();
    });
});

$$("[data-ordine]").forEach((sel) => {
    sel.addEventListener("change", () => {
        stato.ordine = sel.value;
        $$("[data-ordine]").forEach((s) => { s.value = stato.ordine; });
        render();
    });
});

$("[data-azzera]").addEventListener("click", () => {
    stato.lingua = "tutte"; stato.cond = "tutte"; stato.disp = "tutti"; stato.ordine = "evidenza";
    ["lingua", "cond", "disp"].forEach(sincronizza);
    $$("[data-ordine]").forEach((s) => { s.value = "evidenza"; });
    render();
});

const barra = $("[data-barra]");
const soglia = barra ? barra.offsetTop : 0;
window.addEventListener("scroll", () => {
    if (barra) barra.classList.toggle("is-stuck", window.scrollY > soglia);
}, { passive: true });

/* ------------------------------------------------------------------ AVVIO */
function messaggio(titolo, testo) {
    $("[data-caricamento]").innerHTML = `<h1>${titolo}</h1><p>${testo}</p>`;
    $("[data-caricamento]").hidden = false;
    $("[data-negozio]").hidden = true;
}

async function avvia() {
    if (!CONFIGURATO) {
        messaggio("Vetrina non ancora collegata", "Manca la configurazione del progetto in <code>js/sb.js</code>.");
        return;
    }

    const slug = slugDaUrl();
    try {
        const negozio = await negozioPerSlug(slug);
        if (!negozio) {
            messaggio("Catalogo non trovato", "L'indirizzo non corrisponde a nessun negozio attivo.");
            return;
        }

        document.title = `${negozio.nome} — catalogo`;
        $$("[data-nome]").forEach((el) => { el.textContent = negozio.nome; });
        $("[data-sigla]").textContent = (negozio.nome || "?").slice(0, 1).toUpperCase();
        $("[data-handle]").textContent = negozio.handle || `shop.biolinkstudio.it/${negozio.slug}`;
        $("[data-bio]").textContent = negozio.bio || "";
        $("[data-bio]").hidden = !negozio.bio;
        $("[data-orario]").textContent = negozio.orario_live || "";
        $("[data-orario-box]").hidden = !negozio.orario_live;

        PRODOTTI = await prodottiDi(negozio.id);
        $("[data-caricamento]").hidden = true;
        $("[data-negozio]").hidden = false;
        render();
    } catch (err) {
        messaggio("Qualcosa non ha funzionato", err.message);
    }
}

avvia();
