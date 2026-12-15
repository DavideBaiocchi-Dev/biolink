/* ==========================================================================
   DEMO — pannello di gestione
   Quello che vede il venditore, non il cliente. Lavora sullo stesso elenco
   di demo-dati.js: e' una demo senza server, quindi le modifiche restano
   finche' non si ricarica la pagina.
   ========================================================================== */
(function () {
    "use strict";

    var PRODOTTI = window.DEMO.prodotti;
    var NOMI_TIPO = window.DEMO.NOMI_TIPO;
    var euro = window.DEMO.euro;
    var codice = window.DEMO.codice;
    var foto = window.DEMO.foto;
    var montaFoto = window.DEMO.montaFoto;

    function $(sel, ctx) { return (ctx || document).querySelector(sel); }
    function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

    // Due stati soli: in diretta non serve altro, e meno scelte = meno errori.
    var STATI = [
        { val: "disponibile", et: "Disponibile" },
        { val: "terminato", et: "Terminato" }
    ];

    var filtro = { q: "", tipo: "tutti", disp: "tutti" };

    /* ---------------------------------------------------------- RIEPILOGO */
    function aggiornaNumeri() {
        var online = PRODOTTI.filter(function (p) { return p.stato === "disponibile"; });
        var valore = online.reduce(function (s, p) { return s + p.prezzo; }, 0);
        $("[data-n-online]").textContent = online.length;
        $("[data-n-venduti]").textContent = PRODOTTI.filter(function (p) { return p.stato === "terminato"; }).length;
        $("[data-n-valore]").textContent = euro(valore);
    }

    /* ------------------------------------------------------------- ELENCO */
    var elenco = $("[data-elenco]");

    function rigaHTML(p) {
        return '' +
            '<li class="riga" data-riga="' + p.id + '">' +
            '  <div class="riga__foto"><img src="' + foto(p, false) + '" alt=""></div>' +
            '  <div class="riga__testo">' +
            '    <h3>' + p.nome + '</h3>' +
            '    <p class="riga__meta">' + NOMI_TIPO[p.tipo] + ' · ' + p.lingua + ' · <span class="riga__cod">' + codice(p) + '</span></p>' +
            '  </div>' +
            '  <label class="riga__prezzo">' +
            '    <span class="sr">Prezzo di ' + p.nome + '</span>' +
            '    <input type="number" min="0" step="1" value="' + p.prezzo + '" data-prezzo inputmode="numeric">' +
            '    <b>€</b>' +
            '  </label>' +
            '  <div class="segm" data-stato role="group" aria-label="Stato di ' + p.nome + '">' +
            STATI.map(function (s) {
                return '<button type="button" class="segm__b' + (p.stato === s.val ? " is-on" : "") + '" data-val="' + s.val + '" aria-pressed="' + (p.stato === s.val) + '">' + s.et + '</button>';
            }).join("") +
            '  </div>' +
            '  <button type="button" class="riga__x" data-elimina aria-label="Togli ' + p.nome + ' dal catalogo">' +
            '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13"/></svg>' +
            '  </button>' +
            '</li>';
    }

    function render() {
        var q = filtro.q.trim().toLowerCase();
        var lista = PRODOTTI.filter(function (p) {
            if (filtro.tipo !== "tutti" && p.tipo !== filtro.tipo) return false;
            if (filtro.disp !== "tutti" && p.stato !== filtro.disp) return false;
            if (!q) return true;
            return (p.nome + " " + codice(p) + " " + (p.sotto || "")).toLowerCase().indexOf(q) !== -1;
        });

        elenco.innerHTML = lista.map(rigaHTML).join("");
        $$("img", elenco).forEach(function (img, i) { montaFoto(img, lista[i]); });
        $("[data-vuoto-admin]").hidden = lista.length > 0;
        aggiornaNumeri();
    }

    function trova(el) {
        var riga = el.closest("[data-riga]");
        if (!riga) return null;
        var id = riga.getAttribute("data-riga");
        return PRODOTTI.filter(function (p) { return String(p.id) === id; })[0] || null;
    }

    /* --------------------------------------------------------------- SALVA */
    // Il messaggio di conferma è la parte che vende il pannello: chi guarda
    // deve capire che la modifica è già online, senza pubblicare niente.
    var tostoTimer;
    function tosto(testo) {
        var t = $("[data-tosto]");
        t.textContent = testo;
        t.classList.add("is-on");
        clearTimeout(tostoTimer);
        tostoTimer = setTimeout(function () { t.classList.remove("is-on"); }, 2200);
    }

    /* -------------------------------------------------------------- EVENTI */
    elenco.addEventListener("click", function (e) {
        var b = e.target.closest("[data-stato] [data-val]");
        if (b) {
            var p = trova(b);
            if (!p) return;
            p.stato = b.getAttribute("data-val");
            $$("[data-val]", b.parentElement).forEach(function (x) {
                var on = x === b;
                x.classList.toggle("is-on", on);
                x.setAttribute("aria-pressed", String(on));
            });
            aggiornaNumeri();
            tosto(p.nome + " → " + b.textContent.toLowerCase() + ", aggiornato sul sito");
            return;
        }

        var x = e.target.closest("[data-elimina]");
        if (x) {
            var pr = trova(x);
            if (!pr) return;
            PRODOTTI.splice(PRODOTTI.indexOf(pr), 1);
            render();
            tosto(pr.nome + " tolto dal catalogo");
        }
    });

    elenco.addEventListener("change", function (e) {
        var inp = e.target.closest("[data-prezzo]");
        if (!inp) return;
        var p = trova(inp);
        if (!p) return;
        var v = parseInt(inp.value, 10);
        if (isNaN(v) || v < 0) { inp.value = p.prezzo; return; }
        p.prezzo = v;
        aggiornaNumeri();
        tosto("Prezzo di " + p.nome + " aggiornato a " + euro(v));
    });

    var cerca = $("[data-cerca-admin]");
    var timer;
    cerca.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () { filtro.q = cerca.value; render(); }, 120);
    });

    // Stessa meccanica per le due righe: categoria e disponibilita'.
    [["[data-tipi-admin]", "tipo"], ["[data-disp-admin]", "disp"]].forEach(function (coppia) {
        var riga = $(coppia[0]);
        if (!riga) return;
        riga.addEventListener("click", function (e) {
            var b = e.target.closest("[data-val]");
            if (!b) return;
            filtro[coppia[1]] = b.getAttribute("data-val");
            $$("[data-val]", riga).forEach(function (x) {
                var on = x === b;
                x.classList.toggle("is-on", on);
                x.setAttribute("aria-pressed", String(on));
            });
            render();
        });
    });

    /* ------------------------------------------------------ NUOVO PRODOTTO */
    var sheet = $("[data-nuovo]");
    var form = $("[data-form]");

    function apriNuovo() {
        sheet.hidden = false;
        document.body.classList.add("no-scroll");
        requestAnimationFrame(function () { sheet.classList.add("is-open"); });
        $("#np-nome").focus();
    }

    function chiudiNuovo() {
        sheet.classList.remove("is-open");
        document.body.classList.remove("no-scroll");
        setTimeout(function () { sheet.hidden = true; }, 240);
    }

    $("[data-apri-nuovo]").addEventListener("click", apriNuovo);
    sheet.addEventListener("click", function (e) {
        if (e.target.hasAttribute("data-chiudi-nuovo") || e.target.closest("[data-chiudi-nuovo]")) chiudiNuovo();
    });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !sheet.hidden) chiudiNuovo();
    });

    // La foto scelta resta nel browser (object URL): la demo non carica nulla
    // da nessuna parte, serve solo a far vedere il gesto.
    var anteprima = $("[data-anteprima]");
    var fotoScelta = "";
    $("#np-foto").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        fotoScelta = URL.createObjectURL(f);
        anteprima.innerHTML = '<img src="' + fotoScelta + '" alt="">';
        anteprima.classList.add("is-piena");
    });

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        var nome = $("#np-nome").value.trim();
        var prezzo = parseInt($("#np-prezzo").value, 10);
        if (!nome || isNaN(prezzo)) return;

        PRODOTTI.unshift({
            id: "new-" + Date.now(),
            tipo: $("#np-tipo").value,
            nome: nome,
            sotto: $("#np-sotto").value.trim() || "Aggiunto dal pannello",
            lingua: $("#np-lingua").value,
            cond: $("#np-cond").value,
            prezzo: prezzo,
            stato: "disponibile",
            foto: fotoScelta
        });

        form.reset();
        fotoScelta = "";
        anteprima.innerHTML = "Nessuna foto";
        anteprima.classList.remove("is-piena");
        chiudiNuovo();
        filtro.q = ""; filtro.tipo = "tutti"; filtro.disp = "tutti"; cerca.value = "";
        $$("[data-tipi-admin] [data-val], [data-disp-admin] [data-val]").forEach(function (x) {
            var on = x.getAttribute("data-val") === "tutti";
            x.classList.toggle("is-on", on);
            x.setAttribute("aria-pressed", String(on));
        });
        render();
        tosto(nome + " è online sul catalogo");
    });

    render();
})();
