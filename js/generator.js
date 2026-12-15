/* ====== GENERATORE BIOLINK — logica client-side ====== */
(() => {
    "use strict";

    const STORE_KEY = "blstudio_generator_v1";
    const CONTACT_EMAIL = "bi0link@proton.me";

    const ACCENTS = ["#00D9FF", "#6D5DFB", "#FF4D9D", "#34D399", "#FFB020", "#FF5C5C", "#FFFFFF"];
    const THEMES = [
        { id: "night",  bg: "radial-gradient(120% 80% at 50% 0%, #16263a 0%, #0a0a0a 70%)" },
        { id: "aurora", bg: "linear-gradient(160deg, #0f2027 0%, #203a43 50%, #2c5364 100%)" },
        { id: "sunset", bg: "linear-gradient(160deg, #2b1055 0%, #7597de 100%)" },
        { id: "mono",   bg: "linear-gradient(160deg, #1a1a1a 0%, #000000 100%)" },
        { id: "rose",   bg: "linear-gradient(160deg, #3a1c2e 0%, #1a0d14 100%)" },
    ];

    const SOCIAL_BASE = {
        instagram: "https://instagram.com/",
        tiktok: "https://tiktok.com/@",
        youtube: "https://youtube.com/@",
        x: "https://x.com/",
    };

    /* stato di default */
    let state = {
        name: "@iltuonome",
        bio: "Creator · Streamer · Music",
        avatar: "",
        accent: "#00D9FF",
        theme: "night",
        links: [{ title: "Il mio sito", url: "https://" }],
        socials: { instagram: "", tiktok: "", youtube: "", x: "" },
    };

    /* ---- DOM ---- */
    const $ = (id) => document.getElementById(id);
    const els = {
        avatarInput: $("avatarInput"),
        avatarPreview: $("avatarPreview"),
        avatarClear: $("avatarClear"),
        name: $("nameInput"),
        bio: $("bioInput"),
        swatches: $("swatches"),
        accentCustom: $("accentCustom"),
        themes: $("themes"),
        addLink: $("addLink"),
        linksList: $("linksList"),
        requestBtn: $("requestBtn"),
        shareBtn: $("shareBtn"),
        hint: $("hint"),
        // preview
        screen: $("phoneScreen"),
        blAvatar: $("blAvatar"),
        blName: $("blName"),
        blBio: $("blBio"),
        blLinks: $("blLinks"),
        blSocials: $("blSocials"),
    };

    /* ---- util ---- */
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    const normUrl = (u) => {
        u = (u || "").trim();
        if (!u) return "#";
        if (!/^https?:\/\//i.test(u) && !u.startsWith("#")) u = "https://" + u;
        return u;
    };

    const themeBg = (id) => (THEMES.find((t) => t.id === id) || THEMES[0]).bg;

    /* ---- persistenza ---- */
    function save() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    }
    function loadStored() {
        // priorità: hash condiviso → localStorage
        if (location.hash.length > 3) {
            try {
                const decoded = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(1)))));
                state = Object.assign(state, decoded);
                return;
            } catch (e) {}
        }
        try {
            const raw = localStorage.getItem(STORE_KEY);
            if (raw) state = Object.assign(state, JSON.parse(raw));
        } catch (e) {}
    }

    /* ---- render preview ---- */
    function renderPreview() {
        els.screen.style.setProperty("--accent", state.accent);
        els.screen.style.background = themeBg(state.theme);

        els.blName.textContent = state.name || "@iltuonome";
        els.blBio.textContent = state.bio || "";

        if (state.avatar) {
            els.blAvatar.style.backgroundImage = `url('${state.avatar}')`;
            els.blAvatar.innerHTML = "";
        } else {
            els.blAvatar.style.backgroundImage = "";
            els.blAvatar.innerHTML = '<i class="fas fa-user"></i>';
        }

        els.blLinks.innerHTML = state.links
            .filter((l) => (l.title || "").trim())
            .map((l) => `<a class="bl-link" href="${esc(normUrl(l.url))}" target="_blank" rel="noopener">${esc(l.title)}</a>`)
            .join("");

        const socials = Object.entries(state.socials)
            .filter(([, v]) => (v || "").trim())
            .map(([k, v]) => {
                const icon = k === "x" ? "fa-x-twitter" : `fa-${k}`;
                const handle = v.trim().replace(/^@/, "");
                return `<a href="${esc(SOCIAL_BASE[k] + handle)}" target="_blank" rel="noopener" aria-label="${k}"><i class="fab ${icon}"></i></a>`;
            })
            .join("");
        els.blSocials.innerHTML = socials;
    }

    /* ---- render editor (link rows) ---- */
    function renderLinks() {
        els.linksList.innerHTML = "";
        state.links.forEach((l, i) => {
            const row = document.createElement("div");
            row.className = "link-row";
            row.innerHTML = `
                <input type="text" placeholder="Titolo" data-i="${i}" data-k="title" value="${esc(l.title)}">
                <input type="text" placeholder="https://..." data-i="${i}" data-k="url" value="${esc(l.url)}">
                <button type="button" data-del="${i}" aria-label="Rimuovi link"><i class="fas fa-trash"></i></button>`;
            els.linksList.appendChild(row);
        });
    }

    /* ---- render swatches & themes ---- */
    function renderControls() {
        els.swatches.innerHTML = ACCENTS.map((c) =>
            `<div class="swatch${c === state.accent ? " selected" : ""}" style="background:${c}" data-accent="${c}"></div>`).join("");
        els.themes.innerHTML = THEMES.map((t) =>
            `<div class="theme-chip${t.id === state.theme ? " selected" : ""}" style="background:${t.bg}" data-theme="${t.id}"></div>`).join("");
    }

    function syncInputs() {
        els.name.value = state.name === "@iltuonome" ? "" : state.name;
        els.bio.value = state.bio === "Creator · Streamer · Music" ? "" : state.bio;
        els.accentCustom.value = /^#[0-9a-f]{6}$/i.test(state.accent) ? state.accent : "#00D9FF";
        if (state.avatar) {
            els.avatarPreview.style.backgroundImage = `url('${state.avatar}')`;
            els.avatarPreview.innerHTML = "";
        }
        Object.keys(state.socials).forEach((k) => {
            const inp = document.querySelector(`[data-social="${k}"]`);
            if (inp) inp.value = state.socials[k];
        });
    }

    function refreshAll() {
        renderControls();
        renderLinks();
        renderPreview();
        save();
    }

    function flash(msg) {
        els.hint.textContent = msg;
        els.hint.classList.add("flash");
        clearTimeout(flash._t);
        flash._t = setTimeout(() => {
            els.hint.classList.remove("flash");
            els.hint.textContent = "Il tuo lavoro si salva automaticamente in questo browser.";
        }, 2600);
    }

    /* ---- events ---- */
    function wire() {
        els.name.addEventListener("input", (e) => { state.name = e.target.value || "@iltuonome"; renderPreview(); save(); });
        els.bio.addEventListener("input", (e) => { state.bio = e.target.value || "Creator · Streamer · Music"; renderPreview(); save(); });

        els.accentCustom.addEventListener("input", (e) => {
            state.accent = e.target.value;
            renderControls(); renderPreview(); save();
        });

        els.swatches.addEventListener("click", (e) => {
            const s = e.target.closest("[data-accent]");
            if (!s) return;
            state.accent = s.dataset.accent;
            els.accentCustom.value = /^#[0-9a-f]{6}$/i.test(state.accent) ? state.accent : els.accentCustom.value;
            renderControls(); renderPreview(); save();
        });

        els.themes.addEventListener("click", (e) => {
            const t = e.target.closest("[data-theme]");
            if (!t) return;
            state.theme = t.dataset.theme;
            renderControls(); renderPreview(); save();
        });

        // links (event delegation)
        els.linksList.addEventListener("input", (e) => {
            const inp = e.target.closest("input[data-i]");
            if (!inp) return;
            state.links[+inp.dataset.i][inp.dataset.k] = inp.value;
            renderPreview(); save();
        });
        els.linksList.addEventListener("click", (e) => {
            const del = e.target.closest("[data-del]");
            if (!del) return;
            state.links.splice(+del.dataset.del, 1);
            renderLinks(); renderPreview(); save();
        });
        els.addLink.addEventListener("click", () => {
            if (state.links.length >= 8) { flash("Max 8 link nell'anteprima."); return; }
            state.links.push({ title: "", url: "https://" });
            renderLinks(); renderPreview(); save();
        });

        // socials
        document.querySelectorAll("[data-social]").forEach((inp) => {
            inp.addEventListener("input", () => {
                state.socials[inp.dataset.social] = inp.value;
                renderPreview(); save();
            });
        });

        // avatar
        els.avatarInput.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) { flash("Immagine troppo grande (max 2MB)."); return; }
            const reader = new FileReader();
            reader.onload = () => {
                state.avatar = reader.result;
                els.avatarPreview.style.backgroundImage = `url('${state.avatar}')`;
                els.avatarPreview.innerHTML = "";
                renderPreview(); save();
            };
            reader.readAsDataURL(file);
        });
        els.avatarClear.addEventListener("click", () => {
            state.avatar = "";
            els.avatarPreview.style.backgroundImage = "";
            els.avatarPreview.innerHTML = '<i class="fas fa-user"></i>';
            renderPreview(); save();
        });

        // copia anteprima (URL condivisibile)
        els.shareBtn.addEventListener("click", async () => {
            const payload = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
            const url = `${location.origin}${location.pathname}#${payload}`;
            try {
                await navigator.clipboard.writeText(url);
                flash("Link copiato! Incollalo per ritrovare la tua anteprima.");
            } catch (e) {
                location.hash = payload;
                flash("Anteprima salvata nell'URL (copialo dalla barra).");
            }
        });

        // richiedi questo biolink → mailto precompilato
        els.requestBtn.addEventListener("click", () => {
            const lines = [
                "Ciao BioLink Studio, vorrei questo BioLink:",
                "",
                `Nome/handle: ${state.name}`,
                `Bio: ${state.bio}`,
                `Colore accento: ${state.accent}`,
                `Stile sfondo: ${state.theme}`,
                "",
                "Link:",
                ...state.links.filter((l) => l.title.trim()).map((l) => ` - ${l.title}: ${normUrl(l.url)}`),
                "",
                "Social:",
                ...Object.entries(state.socials).filter(([, v]) => v.trim()).map(([k, v]) => ` - ${k}: ${v}`),
            ];
            const subject = encodeURIComponent("Richiesta BioLink dal generatore");
            const body = encodeURIComponent(lines.join("\n"));
            window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
        });
    }

    /* ---- init ---- */
    document.addEventListener("DOMContentLoaded", () => {
        loadStored();
        if (!Array.isArray(state.links) || !state.links.length) state.links = [{ title: "Il mio sito", url: "https://" }];
        if (!state.socials) state.socials = { instagram: "", tiktok: "", youtube: "", x: "" };
        wire();
        syncInputs();
        refreshAll();
    });
})();
