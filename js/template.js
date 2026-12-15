/* ==========================================================================
   PAGINA TEMPLATE — filtri con animazione d'ingresso
   ========================================================================== */
(() => {
    "use strict";

    const grid = document.getElementById("tplGrid");
    const bar = document.getElementById("filters");
    if (!grid || !bar) return;

    const items = Array.from(grid.querySelectorAll(".tpl-item"));
    const buttons = Array.from(bar.querySelectorAll(".filter-btn"));
    const counter = document.getElementById("tplCount");

    /* conteggio per categoria, scritto accanto all'etichetta */
    const totals = items.reduce((acc, el) => {
        const c = el.dataset.cat;
        acc[c] = (acc[c] || 0) + 1;
        return acc;
    }, {});
    buttons.forEach((b) => {
        const f = b.dataset.filter;
        const n = f === "all" ? items.length : (totals[f] || 0);
        const small = document.createElement("small");
        small.textContent = n;
        b.append(" ", small);
    });

    /* messaggio "nessun risultato" */
    const empty = document.createElement("p");
    empty.className = "tpl-empty";
    empty.textContent = "Nessun template in questa categoria — per ora.";
    empty.hidden = true;
    grid.append(empty);

    let current = "all";

    function apply(filter, animate = true) {
        current = filter;
        let shown = 0;

        items.forEach((el) => {
            const match = filter === "all" || el.dataset.cat === filter;
            el.classList.toggle("is-hidden", !match);
            el.classList.remove("is-enter");
            if (match) {
                el.style.setProperty("--i", shown);
                shown++;
            }
        });

        if (animate) {
            // forza il reflow così l'animazione riparte a ogni cambio filtro
            void grid.offsetWidth;
            items.forEach((el) => {
                if (!el.classList.contains("is-hidden")) el.classList.add("is-enter");
            });
        }

        empty.hidden = shown > 0;
        if (counter) counter.textContent = shown;

        buttons.forEach((b) => b.classList.toggle("active", b.dataset.filter === filter));

        // tiene il filtro attivo in vista sulla barra scorrevole
        const active = buttons.find((b) => b.dataset.filter === filter);
        if (active && active.scrollIntoView) {
            active.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
        }
    }

    bar.addEventListener("click", (e) => {
        const btn = e.target.closest(".filter-btn");
        if (!btn || btn.dataset.filter === current) return;
        apply(btn.dataset.filter);
        history.replaceState(null, "", btn.dataset.filter === "all" ? location.pathname : "#" + btn.dataset.filter);
    });

    /* filtro iniziale da hash (#games, #anime…) */
    const hash = location.hash.replace("#", "");
    if (hash && buttons.some((b) => b.dataset.filter === hash)) {
        apply(hash, false);
    } else {
        apply("all", false);
    }
})();
