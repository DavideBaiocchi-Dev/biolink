/* ==========================================================================
   DEMO — vetrina del catalogo
   Il finto negozio che vede il cliente. I dati arrivano da demo-dati.js,
   condivisi con il pannello di gestione.
   ========================================================================== */
(function () {
    "use strict";

    var PRODOTTI = window.DEMO.prodotti;
    var NOMI_TIPO = window.DEMO.NOMI_TIPO;
    var ETICHETTE_COND = window.DEMO.ETICHETTE_COND;
    var euro = window.DEMO.euro;
    var codice = window.DEMO.codice;
    var foto = window.DEMO.foto;
    var montaFoto = window.DEMO.montaFoto;

    /* -------------------------------------------------------------- HELPER */
    function $(sel, ctx) { return (ctx || document).querySelector(sel); }
    function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

    /* ---------------------------------------------------------------- STATO */
    var stato = { q: "", tipo: "tutti", lingua: "tutte", cond: "tutte", disp: "tutti", ordine: "evidenza" };

    function filtra() {
        var q = stato.q.trim().toLowerCase();
        var out = PRODOTTI.filter(function (p) {
            if (stato.tipo !== "tutti" && p.tipo !== stato.tipo) return false;
            if (stato.lingua !== "tutte" && p.lingua !== stato.lingua) return false;
            if (stato.cond !== "tutte" && p.cond !== stato.cond) return false;
            if (stato.disp === "disponibili" && p.stato !== "disponibile") return false;
            if (stato.disp === "terminati" && p.stato !== "terminato") return false;
            if (!q) return true;
            var testo = [p.nome, p.num || "", p.sotto, p.rarita || "", NOMI_TIPO[p.tipo], codice(p)].join(" ").toLowerCase();
            return testo.indexOf(q) !== -1;
        });

        if (stato.ordine === "prezzo-asc") out.sort(function (a, b) { return a.prezzo - b.prezzo; });
        else if (stato.ordine === "prezzo-desc") out.sort(function (a, b) { return b.prezzo - a.prezzo; });
        else out.sort(function (a, b) { return (b.top === true) - (a.top === true); });

        return out;
    }

    // Quanti filtri sono attivi: serve al pallino sul tasto "Filtri" del mobile.
    function attivi() {
        var n = 0;
        if (stato.lingua !== "tutte") n++;
        if (stato.cond !== "tutte") n++;
        if (stato.disp !== "tutti") n++;
        if (stato.ordine !== "evidenza") n++;
        return n;
    }

    /* -------------------------------------------------------------- RENDER */
    var griglia = $("[data-griglia]");
    var vuoto = $("[data-vuoto]");
    var contatore = $("[data-contatore]");
    var conta = $("[data-conta-filtri]");

    function schedaHTML(p) {
        var terminato = p.stato === "terminato";
        var sigillato = p.tipo !== "singola";
        // Un badge solo per angolo: su schermo stretto due badge si accavallano.
        var badgeStato = terminato ? '<span class="scheda__stato scheda__stato--terminato">Terminato</span>'
            : p.top ? '<span class="scheda__stato scheda__stato--top">Pezzo forte</span>' : "";

        return '' +
            '<article class="scheda' + (terminato ? " is-terminato" : "") + (sigillato ? " is-sigillato" : "") + '" data-prod="' + p.id + '" tabindex="0" role="button" aria-label="' + p.nome + ', ' + euro(p.prezzo) + '">' +
            '  <div class="scheda__foto">' +
            '    <img src="' + foto(p, false) + '" alt="' + p.nome + '" loading="lazy" decoding="async">' +
            badgeStato +
            '    <span class="scheda__tipo">' + NOMI_TIPO[p.tipo] + '</span>' +
            '  </div>' +
            '  <div class="scheda__info">' +
            '    <h3>' + p.nome + '</h3>' +
            '    <p class="scheda__meta">' + p.sotto + (p.num ? " · " + p.num : "") + ' · ' + p.lingua + '</p>' +
            '    <div class="scheda__riga">' +
            '      <span class="pill">' + p.cond + '</span>' +
            '      <b class="scheda__prezzo">' + euro(p.prezzo) + '</b>' +
            '    </div>' +
            '  </div>' +
            '</article>';
    }

    function render() {
        var lista = filtra();
        griglia.innerHTML = lista.map(schedaHTML).join("");
        $$("img", griglia).forEach(function (img, i) { montaFoto(img, lista[i]); });

        vuoto.hidden = lista.length > 0;
        var disp = lista.filter(function (p) { return p.stato === "disponibile"; }).length;
        contatore.textContent = lista.length + (lista.length === 1 ? " prodotto" : " prodotti") + " · " + disp + " disponibili";

        var n = attivi();
        conta.textContent = n ? String(n) : "";
        conta.hidden = !n;
    }

    /* ------------------------------------------------------------ DETTAGLIO */
    var modale = $("[data-modale]");
    var modaleCorpo = $("[data-modale-corpo]");
    var ultimoFocus = null;

    function apriDettaglio(id) {
        var p = PRODOTTI.filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        var terminato = p.stato === "terminato";

        modaleCorpo.innerHTML = '' +
            '<div class="dett__foto' + (p.tipo !== "singola" ? " dett__foto--sigillato" : "") + '">' +
            '  <img src="' + foto(p, true) + '" alt="' + p.nome + '">' +
            '</div>' +
            '<div class="dett__testo">' +
            '  <span class="dett__codice">' + NOMI_TIPO[p.tipo] + ' · ' + codice(p) + '</span>' +
            '  <h2>' + p.nome + '</h2>' +
            '  <p class="dett__meta">' + p.sotto + (p.num ? " · " + p.num : "") + (p.rarita ? " · " + p.rarita : "") + ' · ' + p.lingua + '</p>' +
            '  <div class="dett__prezzo"><b>' + euro(p.prezzo) + '</b><span>' + (terminato ? "Non più disponibile" : "spedizione tracciata 6€") + '</span></div>' +
            '  <dl class="dett__specs">' +
            '    <div><dt>Condizione</dt><dd>' + (ETICHETTE_COND[p.cond] || p.cond) + '</dd></div>' +
            '    <div><dt>Lingua</dt><dd>' + p.lingua + '</dd></div>' +
            '    <div><dt>Tipo</dt><dd>' + NOMI_TIPO[p.tipo] + '</dd></div>' +
            '    <div><dt>Stato</dt><dd>' + p.stato.charAt(0).toUpperCase() + p.stato.slice(1) + '</dd></div>' +
            '  </dl>' +
            (p.note ? '<p class="dett__note">' + p.note + '</p>' : "") +
            // Niente pulsanti d'acquisto: la trattativa avviene in diretta,
            // il sito serve solo a far vedere cosa c'e' e a dare il codice.
            '  <div class="dett__live' + (terminato ? " is-off" : "") + '">' +
            (terminato
                ? '<span class="dett__live-label">Non più disponibile</span>' +
                '<p class="dett__live-testo">Questo pezzo è terminato.</p>'
                : '<span class="dett__live-label">Come si prende</span>' +
                '<p class="dett__live-testo">Scrivi <b>' + codice(p) + '</b> nella chat della live: lo cerco subito e te lo mostro in diretta.</p>') +
            '  </div>' +
            '</div>';

        $$("img", modaleCorpo).forEach(function (img) { montaFoto(img, p); });

        ultimoFocus = document.activeElement;
        modale.hidden = false;
        document.body.classList.add("no-scroll");
        requestAnimationFrame(function () { modale.classList.add("is-open"); });
        var chiudi = $("[data-chiudi]", modale);
        if (chiudi) chiudi.focus();
    }

    function chiudiDettaglio() {
        modale.classList.remove("is-open");
        document.body.classList.remove("no-scroll");
        setTimeout(function () { modale.hidden = true; modaleCorpo.innerHTML = ""; }, 220);
        if (ultimoFocus) ultimoFocus.focus();
    }

    /* --------------------------------------------------------------- EVENTI */
    griglia.addEventListener("click", function (e) {
        var s = e.target.closest("[data-prod]");
        if (s) apriDettaglio(s.getAttribute("data-prod"));
    });

    griglia.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        var s = e.target.closest("[data-prod]");
        if (!s) return;
        e.preventDefault();
        apriDettaglio(s.getAttribute("data-prod"));
    });

    modale.addEventListener("click", function (e) {
        if (e.target.hasAttribute("data-chiudi") || e.target.closest("[data-chiudi]")) chiudiDettaglio();
    });

    /* ------------------------------------------------------- PANNELLO FILTRI */
    // Su mobile i filtri stanno in un pannello che sale dal basso: nella barra
    // fissa resta solo la ricerca, così il catalogo si vede davvero.
    var pannello = $("[data-pannello]");
    var apriBtn = $("[data-apri-filtri]");

    function apriPannello() {
        pannello.hidden = false;
        document.body.classList.add("no-scroll");
        requestAnimationFrame(function () { pannello.classList.add("is-open"); });
    }

    function chiudiPannello() {
        pannello.classList.remove("is-open");
        document.body.classList.remove("no-scroll");
        setTimeout(function () { pannello.hidden = true; }, 240);
    }

    apriBtn.addEventListener("click", apriPannello);
    pannello.addEventListener("click", function (e) {
        if (e.target.hasAttribute("data-chiudi-pannello") || e.target.closest("[data-chiudi-pannello]")) chiudiPannello();
    });

    document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;
        if (!modale.hidden) chiudiDettaglio();
        else if (!pannello.hidden) chiudiPannello();
    });

    /* ------------------------------------------------------ FILTRI E RICERCA */
    var ricerca = $("[data-ricerca]");
    var timer;
    ricerca.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () { stato.q = ricerca.value; render(); }, 120);
    });

    // Uno stesso valore può comparire in più gruppi (barra e pannello):
    // li teniamo allineati aggiornando ogni gruppo con la stessa chiave.
    function sincronizza(chiave) {
        $$('[data-filtro="' + chiave + '"]').forEach(function (g) {
            $$("[data-val]", g).forEach(function (b) {
                var on = b.getAttribute("data-val") === stato[chiave];
                b.classList.toggle("is-on", on);
                b.setAttribute("aria-pressed", String(on));
            });
        });
    }

    $$("[data-filtro]").forEach(function (gruppo) {
        var chiave = gruppo.getAttribute("data-filtro");
        gruppo.addEventListener("click", function (e) {
            var btn = e.target.closest("[data-val]");
            if (!btn) return;
            stato[chiave] = btn.getAttribute("data-val");
            sincronizza(chiave);
            render();
        });
    });

    $$("[data-ordine]").forEach(function (sel) {
        sel.addEventListener("change", function () {
            stato.ordine = sel.value;
            $$("[data-ordine]").forEach(function (s) { s.value = stato.ordine; });
            render();
        });
    });

    $("[data-azzera]").addEventListener("click", function () {
        stato.lingua = "tutte"; stato.cond = "tutte"; stato.disp = "tutti"; stato.ordine = "evidenza";
        ["lingua", "cond", "disp"].forEach(sincronizza);
        $$("[data-ordine]").forEach(function (s) { s.value = "evidenza"; });
        render();
    });

    /* -------------------------------------------------------- BARRA STICKY */
    var barra = $("[data-barra]");
    var soglia = barra ? barra.offsetTop : 0;
    window.addEventListener("scroll", function () {
        if (!barra) return;
        barra.classList.toggle("is-stuck", window.scrollY > soglia);
    }, { passive: true });

    render();
})();
