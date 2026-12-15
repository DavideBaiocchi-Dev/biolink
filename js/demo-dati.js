/* ==========================================================================
   DEMO — dati condivisi
   Il catalogo di esempio e le funzioni che lo descrivono, usati sia dalla
   vetrina (demo.js) sia dal pannello di gestione (demo-admin.js). Sta tutto
   in memoria: e' una demo, al ricaricamento la pagina riparte da qui.
   ========================================================================== */
window.DEMO = (function () {
    "use strict";

    var CDN = "https://images.pokemontcg.io/";

    /* ------------------------------------------------------------ CATALOGO */
    // tipo:   singola | bustina | display | box
    // stato:  disponibile | terminato
    // set:    codice del set sul CDN, per foto e logo
    var PRODOTTI = [
        {
            id: "p-bundle", tipo: "bundle", nome: "Bundle Fiamme Spettrali",
            sotto: "Fiamme Spettrali \u00b7 Bundle", lingua: "IT", cond: "Sigillato", prezzo: 40,
            stato: "disponibile", top: true, qta: 4,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/6fb723ad-59b7-408b-a053-51bb494a3a1a.jpg",
            note: "Bundle sigillato, confezione integra mai aperta."
        },
        {
            id: "p-etb", tipo: "etb", nome: "Elite Trainer Box Corona Astrale",
            sotto: "Corona Astrale \u00b7 9 buste + accessori", lingua: "IT", cond: "Sigillato", prezzo: 55,
            stato: "disponibile", top: true, qta: 3,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/2b54a04e-aa0f-4856-a42b-c6472eaaf655.webp",
            note: "9 buste, carte Energia, dadi e portacarte. Scatola integra."
        },
        {
            id: "p-bustina", tipo: "bustina", nome: "Bustina Rivali Predestinati",
            sotto: "Rivali Predestinati \u00b7 10 carte", lingua: "IT", cond: "Sigillato", prezzo: 6,
            stato: "disponibile", qta: 60,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/df04ffd1-e04d-41b0-972f-7e45126a0b00.jpg",
            note: "Artwork della confezione assortito."
        },
        {
            id: "p-display", tipo: "display", nome: "Booster Box Storm Emeralda",
            sotto: "Storm Emeralda \u00b7 Display", lingua: "JP", cond: "Sigillato", prezzo: 162,
            stato: "disponibile", top: true, qta: 2,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/63f807b0-5ea5-4bf2-b4e2-2acb7bca8f0e.webp",
            note: "Cartone integro mai aperto, import diretto."
        },
        {
            id: "p-special", tipo: "box", nome: "Pok\u00e9mon Center Special Box Tohoku's Pikachu",
            sotto: "Pok\u00e9mon Center Japan", lingua: "JP", cond: "Sigillato", prezzo: 200,
            stato: "disponibile", top: true, qta: 1,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/2d6c8a40-bc12-4172-a339-359db1e48a96.jpg",
            note: "Esclusiva dei Pok\u00e9mon Center giapponesi, fuori produzione."
        },
        {
            id: "p-boosterbox", tipo: "boosterbox", nome: "Booster Box Mega Dream ex M2a",
            sotto: "Mega Dream ex (M2a) \u00b7 30 buste", lingua: "JP", cond: "Sigillato", prezzo: 109,
            stato: "disponibile", top: true, qta: 3,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/29bc13e4-bebc-4a8b-9c57-1afb0c94c91b.jpg",
            note: "Booster box giapponese da 30 buste, cartone integro."
        },
        {
            id: "p-gem1", tipo: "box", nome: "GEM Pack Vol. 1 Sprigatito",
            sotto: "GEM Pack Vol. 1", lingua: "CN", cond: "Sigillato", prezzo: 60,
            stato: "disponibile", qta: 2,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/958fab8e-8db2-4cfe-8744-2d731c297d81.webp",
            note: "Formato esclusivo del mercato asiatico."
        },
        {
            id: "p-gem2", tipo: "promo", nome: "GEM Pack Vol. 2",
            sotto: "GEM Pack Vol. 2", lingua: "CN", cond: "Sigillato", prezzo: 70,
            stato: "terminato", qta: 0,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/186165ac-d9f2-475e-be02-c17fb0b6c130.jpg",
            note: "Terminato: se rientra lo segnalo sui social."
        },
        {
            id: "p-collezione", tipo: "collezione", nome: "Set portachiavi con cornice a sorpresa \u2014 Charizard",
            sotto: "Collezione Charizard", lingua: "CN", cond: "Sigillato", prezzo: 30,
            stato: "disponibile", qta: 5,
            foto: "https://pub-4c55e6554b3a426cad9288b33c9069d0.r2.dev/carte/cmsi5x3380001l0ew3rt9f7vo/2d445ecb-5ef4-433d-bb51-8dc200dd69ff.jpg",
            note: "Set da collezione con portachiavi e cornice a sorpresa."
        }
    ];
    var NOMI_TIPO = {
        bundle: "Bundle", etb: "Elite Trainer Box", bustina: "Bustina", display: "Display",
        boosterbox: "Booster Box", box: "Box", promo: "Promo", collezione: "Collezione"
    };

    var ETICHETTE_COND = {
        "NM": "Near Mint", "EX": "Excellent", "GD": "Good",
        "PSA 8": "Gradata PSA 8", "PSA 9": "Gradata PSA 9",
        "Sigillato": "Sigillato di fabbrica"
    };

    function euro(n) {
        return n.toLocaleString("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }

    function codice(p) {
        // Codice che il cliente cita in diretta: corto e senza ambiguita'.
        // I prodotti aggiunti dal pannello non hanno il numero di carta, quindi
        // ripieghiamo sulla coda dell'id: mai lasciare la scheda senza codice.
        if (p.tipo === "singola" && p.num) return p.nome.slice(0, 3).toUpperCase() + "-" + p.num.split("/")[0];
        var coda = String(p.id).split("-")[1] || String(p.id);
        return p.tipo.slice(0, 3).toUpperCase() + "-" + coda.slice(-4).toUpperCase();
    }

    function foto(p, grande) {
        if (p.foto) return p.foto;                       // immagine caricata dal pannello
        if (!p.set) return "";                           // prodotto nuovo senza set: solo segnaposto
        if (p.tipo === "singola") return CDN + p.set + "/" + String(p.id).split("-")[1] + (grande ? "_hires" : "") + ".png";
        return CDN + p.set + "/logo.png";                // per i sigillati usiamo il logo del set
    }

    // Meglio una scheda completa senza foto che un riquadro rotto.
    function montaFoto(img, p) {
        if (!img.getAttribute("src")) { segnaposto(img, p); return; }
        img.addEventListener("error", function () { segnaposto(img, p); }, { once: true });
    }

    function segnaposto(img, p) {
        var box = img.parentElement;
        if (!box || box.classList.contains("is-fallback")) return;
        box.classList.add("is-fallback");
        box.setAttribute("data-sigla", p.nome.replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 2).toUpperCase() || "??");
        img.remove();
    }

    return {
        prodotti: PRODOTTI,
        NOMI_TIPO: NOMI_TIPO,
        ETICHETTE_COND: ETICHETTE_COND,
        euro: euro,
        codice: codice,
        foto: foto,
        montaFoto: montaFoto
    };
})();
