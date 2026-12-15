/* ==========================================================================
   BIOLINK STUDIO — MOTORE DI INTERAZIONE
   Loader, cursore, scroll engine, reveal, split text, tilt, magnetic,
   marquee reattiva, parallasse, pin orizzontale, lightbox, accordion.
   Nessuna dipendenza esterna.
   ========================================================================== */
(() => {
    "use strict";

    const root = document.documentElement;
    root.classList.remove("no-js");

    const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const TOUCH = matchMedia("(hover: none), (pointer: coarse)").matches;
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;

    /* ------------------------------------------------------- SCROLL ENGINE */
    const subs = [];
    const onScroll = (fn) => { subs.push(fn); fn(scrollState()); };
    let vh = innerHeight, vw = innerWidth, docH = 0, ticking = false;

    function measure() {
        vh = innerHeight;
        vw = innerWidth;
        docH = document.documentElement.scrollHeight - vh;
    }

    function scrollState() {
        const y = scrollY;
        return { y, vh, vw, progress: docH > 0 ? clamp(y / docH) : 0 };
    }

    function tick() {
        const st = scrollState();
        for (const fn of subs) fn(st);
        ticking = false;
    }

    addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(tick);
    }, { passive: true });

    addEventListener("resize", () => { measure(); tick(); }, { passive: true });
    measure();

    /* ------------------------------------------------------------- LOADER */
    function loader() {
        const el = $(".loader");
        const done = () => {
            root.classList.add("is-ready");
            document.body.classList.remove("no-scroll");
            setTimeout(() => { el && el.remove(); start(); }, REDUCED ? 0 : 900);
        };

        if (!el || REDUCED) { root.classList.add("is-ready"); el && el.remove(); start(); return; }

        document.body.classList.add("no-scroll");
        const bar = $(".loader__bar i", el);
        const pct = $(".loader__pct", el);
        let p = 0;
        const t0 = performance.now();

        const step = () => {
            const loaded = document.readyState === "complete";
            const target = loaded ? 100 : 88;
            p = lerp(p, target, loaded ? .22 : .05);
            if (p > 99.3) p = 100;
            if (bar) bar.style.width = p + "%";
            if (pct) pct.textContent = String(Math.round(p)).padStart(3, "0");
            if (p >= 100 && performance.now() - t0 > 650) return done();
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);

        // rete di sicurezza
        setTimeout(() => { if (!root.classList.contains("is-ready")) done(); }, 5000);
    }

    /* ------------------------------------------------------ CURSORE CUSTOM */
    function cursor() {
        if (TOUCH || REDUCED) return;
        const dot = document.createElement("div");
        const ring = document.createElement("div");
        dot.className = "cursor";
        ring.className = "cursor-ring";
        document.body.append(dot, ring);

        let x = vw / 2, y = vh / 2, rx = x, ry = y, active = false;

        addEventListener("pointermove", (e) => {
            x = e.clientX; y = e.clientY;
            if (!active) { active = true; rx = x; ry = y; root.classList.add("has-cursor"); }
        }, { passive: true });

        addEventListener("pointerdown", () => root.classList.add("cursor-hover"));
        addEventListener("pointerup", () => root.classList.remove("cursor-hover"));
        document.addEventListener("mouseleave", () => root.classList.remove("has-cursor"));
        document.addEventListener("mouseenter", () => { if (active) root.classList.add("has-cursor"); });

        const hoverSel = 'a, button, [data-cursor], input, textarea, .tpl-card, .stack-card';
        document.addEventListener("pointerover", (e) => {
            if (e.target.closest && e.target.closest(hoverSel)) root.classList.add("cursor-hover");
        });
        document.addEventListener("pointerout", (e) => {
            if (e.target.closest && e.target.closest(hoverSel)) root.classList.remove("cursor-hover");
        });

        (function loop() {
            rx = lerp(rx, x, .16);
            ry = lerp(ry, y, .16);
            dot.style.transform = `translate3d(${x}px,${y}px,0)`;
            ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
            requestAnimationFrame(loop);
        })();
    }

    /* --------------------------------------------- AURA CHE SEGUE IL DITO */
    function aura() {
        if (REDUCED) return;
        const set = (px, py) => {
            root.style.setProperty("--mx", (px / vw * 100).toFixed(2) + "%");
            root.style.setProperty("--my", (py / vh * 100).toFixed(2) + "%");
        };
        if (TOUCH) {
            // su mobile l'aura si muove con lo scroll
            onScroll(({ progress }) => {
                root.style.setProperty("--mx", (28 + Math.sin(progress * 6.2) * 42).toFixed(2) + "%");
                root.style.setProperty("--my", (18 + progress * 60).toFixed(2) + "%");
            });
        } else {
            addEventListener("pointermove", (e) => set(e.clientX, e.clientY), { passive: true });
        }
    }

    /* ------------------------------------------------------ BARRA PROGRESSO */
    function progressBar() {
        const bar = $(".scroll-progress");
        if (!bar) return;
        onScroll(({ progress }) => { bar.style.transform = `scaleX(${progress})`; });
    }

    /* --------------------------------------------------------------- NAVBAR */
    function navbar() {
        const nav = $(".navbar");
        const burger = $(".burger");
        const menu = $(".mobile-nav");
        if (nav) {
            let last = scrollY;
            onScroll(({ y }) => {
                nav.classList.toggle("is-scrolled", y > 24);
                const down = y > last && y > 320;
                if (!menu || !menu.classList.contains("is-open")) {
                    nav.classList.toggle("is-hidden", down);
                }
                last = y;
            });
        }

        if (burger && menu) {
            $$("a", menu).forEach((a, i) => a.style.setProperty("--i", i));
            const toggle = (force) => {
                const open = force !== undefined ? force : !menu.classList.contains("is-open");
                menu.classList.toggle("is-open", open);
                burger.classList.toggle("is-open", open);
                document.body.classList.toggle("no-scroll", open);
                burger.setAttribute("aria-expanded", String(open));
            };
            burger.addEventListener("click", () => toggle());
            $$("a", menu).forEach((a) => a.addEventListener("click", () => toggle(false)));
            addEventListener("keydown", (e) => { if (e.key === "Escape") toggle(false); });
        }

        // link attivo in base alla sezione
        const secs = $$("section[id], header[id]");
        const links = $$('.nav-links a[href*="#"]');
        if (secs.length && links.length) {
            onScroll(({ y }) => {
                let cur = "";
                for (const s of secs) if (y >= s.offsetTop - 160) cur = s.id;
                links.forEach((l) => l.classList.toggle("active", l.getAttribute("href").endsWith("#" + cur) && !!cur));
            });
        }
    }

    /* ---------------------------------------------------------- SPLIT TEXT */
    function splitText(el, mode) {
        if (el.dataset.splitDone) return;
        el.dataset.splitDone = "1";
        let i = 0;
        const MAX_I = 34; // oltre questa soglia il ritardo non cresce più

        const unit = (content) => {
            const u = document.createElement("span");
            u.className = "split-u";
            u.style.setProperty("--i", Math.min(i++, MAX_I));
            if (typeof content === "string") u.textContent = content;
            else u.append(content);
            return u;
        };

        const build = (node) => {
            const frag = document.createDocumentFragment();
            node.childNodes.forEach((child) => {
                if (child.nodeType === 3) {
                    child.textContent.split(/(\s+)/).forEach((w) => {
                        if (!w) return;
                        if (/^\s+$/.test(w)) { frag.append(document.createTextNode(w)); return; }
                        if (mode === "words") { frag.append(unit(w)); return; }
                        // le lettere restano legate nella parola: niente a-capo a metà
                        const word = document.createElement("span");
                        word.className = "split-w";
                        Array.from(w).forEach((ch) => word.append(unit(ch)));
                        frag.append(word);
                    });
                } else if (child.nodeType === 1) {
                    // il testo in gradiente si anima come blocco unico:
                    // spezzarlo per lettere azzererebbe il background-clip
                    if (child.classList.contains("gradient-text") || child.hasAttribute("data-nosplit")) {
                        frag.append(unit(child.cloneNode(true)));
                    } else {
                        const clone = child.cloneNode(false);
                        clone.append(build(child));
                        frag.append(clone);
                    }
                }
            });
            return frag;
        };

        const out = build(el);
        el.textContent = "";
        el.append(out);
    }

    /* ------------------------------------------------------ REVEAL SU SCROLL */
    function reveals() {
        const targets = $$("[data-anim]");
        // stagger automatico sui figli
        $$("[data-stagger]").forEach((p) => {
            const step = parseFloat(p.dataset.stagger) || .09;
            $$("[data-anim]", p).forEach((c, i) => c.style.setProperty("--delay", (i * step).toFixed(3) + "s"));
        });
        $$("[data-delay]").forEach((el) => el.style.setProperty("--delay", el.dataset.delay + "s"));

        if (REDUCED) { targets.forEach((t) => t.classList.add("is-in")); $$("[data-split]").forEach((t) => t.classList.add("split-in")); return; }

        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                e.target.classList.add("is-in");
                io.unobserve(e.target);
            });
        }, { threshold: .12, rootMargin: "0px 0px -8% 0px" });
        targets.forEach((t) => io.observe(t));

        // titoli divisi
        const splits = $$("[data-split]");
        splits.forEach((el) => splitText(el, el.dataset.split));
        const io2 = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                e.target.classList.add("split-in");
                io2.unobserve(e.target);
            });
        }, { threshold: .2 });
        splits.forEach((t) => io2.observe(t));
    }

    /* -------------------------------------- TESTO CHE SI ACCENDE CON LO SCROLL */
    function highlightText() {
        const blocks = $$("[data-highlight]");
        if (!blocks.length) return;
        blocks.forEach((b) => {
            const words = b.textContent.trim().split(/\s+/);
            b.innerHTML = words.map((w) => `<span class="hl-word">${w}</span>`).join(" ");
            const spans = $$(".hl-word", b);
            if (REDUCED) { spans.forEach((s) => s.classList.add("on")); return; }
            onScroll(() => {
                const r = b.getBoundingClientRect();
                const p = clamp((vh * .82 - r.top) / (r.height + vh * .34));
                const n = Math.round(p * spans.length);
                spans.forEach((s, i) => s.classList.toggle("on", i < n));
            });
        });
    }

    /* -------------------------------------------------- MARQUEE / BANDA KINETICA */
    function marquees() {
        $$(".marquee").forEach((m) => {
            const track = $(".marquee__track", m);
            if (!track || track.dataset.cloned) return;
            track.dataset.cloned = "1";
            const clone = track.cloneNode(true);
            clone.setAttribute("aria-hidden", "true");
            m.append(clone);
            if (REDUCED) { m.querySelectorAll(".marquee__track").forEach((t) => t.style.animation = "none"); }
        });

        // la banda si inclina e accelera con la velocità di scroll
        const bands = $$(".band");
        if (!bands.length || REDUCED) return;
        let last = scrollY, skew = 0, target = 0;
        onScroll(({ y }) => {
            target = clamp((y - last) * .32, -9, 9);
            last = y;
        });
        (function loop() {
            skew = lerp(skew, target, .09);
            target = lerp(target, 0, .07);
            bands.forEach((b) => { b.style.transform = `skewY(${skew.toFixed(2)}deg)`; });
            requestAnimationFrame(loop);
        })();
    }

    /* ---------------------------------------------------------- TILT + SPOT */
    function tilt() {
        $$("[data-tilt], .spot").forEach((el) => {
            const strength = parseFloat(el.dataset.tilt) || 7;
            const doTilt = el.hasAttribute("data-tilt");
            el.addEventListener("pointermove", (e) => {
                const r = el.getBoundingClientRect();
                const px = e.clientX - r.left, py = e.clientY - r.top;
                el.style.setProperty("--px", px + "px");
                el.style.setProperty("--py", py + "px");
                if (doTilt && !TOUCH && !REDUCED) {
                    const nx = px / r.width - .5, ny = py / r.height - .5;
                    el.style.transform =
                        `perspective(1000px) rotateX(${(-ny * strength).toFixed(2)}deg) rotateY(${(nx * strength).toFixed(2)}deg) translateY(-6px)`;
                }
            });
            if (doTilt) {
                el.addEventListener("pointerleave", () => { el.style.transform = ""; });
            }
        });
    }

    /* ------------------------------------------------------------- MAGNETIC */
    function magnetic() {
        if (TOUCH || REDUCED) return;
        $$("[data-magnetic], .btn").forEach((el) => {
            const k = parseFloat(el.dataset.magnetic) || .28;
            el.addEventListener("pointermove", (e) => {
                const r = el.getBoundingClientRect();
                const x = (e.clientX - r.left - r.width / 2) * k;
                const y = (e.clientY - r.top - r.height / 2) * k * 1.4;
                el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
            });
            el.addEventListener("pointerleave", () => { el.style.transform = ""; });
        });
    }

    /* --------------------------------------------------------------- RIPPLE */
    function ripple() {
        document.addEventListener("pointerdown", (e) => {
            const t = e.target.closest(".btn, [data-ripple]");
            if (!t) return;
            const r = t.getBoundingClientRect();
            const size = Math.max(r.width, r.height);
            const s = document.createElement("span");
            s.className = "ripple";
            s.style.width = s.style.height = size + "px";
            s.style.left = (e.clientX - r.left - size / 2) + "px";
            s.style.top = (e.clientY - r.top - size / 2) + "px";
            t.appendChild(s);
            setTimeout(() => s.remove(), 700);
        }, { passive: true });
    }

    /* ------------------------------------------------------------- CONTATORI */
    function counters() {
        const els = $$("[data-count]");
        if (!els.length) return;
        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                const el = e.target;
                io.unobserve(el);
                const to = parseFloat(el.dataset.count);
                const dur = parseInt(el.dataset.countDur || "1500", 10);
                const suffix = el.dataset.suffix || "";
                if (REDUCED) { el.textContent = to + suffix; return; }
                const t0 = performance.now();
                const run = (now) => {
                    const p = clamp((now - t0) / dur);
                    const eased = 1 - Math.pow(1 - p, 3);
                    const v = to * eased;
                    el.textContent = (to % 1 ? v.toFixed(1) : Math.round(v)) + suffix;
                    if (p < 1) requestAnimationFrame(run);
                };
                requestAnimationFrame(run);
            });
        }, { threshold: .5 });
        els.forEach((el) => io.observe(el));
    }

    /* ------------------------------------------------------------ PARALLASSE */
    function parallax() {
        const els = $$("[data-parallax]");
        if (!els.length || REDUCED) return;
        onScroll(() => {
            els.forEach((el) => {
                const speed = parseFloat(el.dataset.parallax) || .15;
                const r = el.getBoundingClientRect();
                const center = r.top + r.height / 2 - vh / 2;
                el.style.transform = `translate3d(0, ${(-center * speed).toFixed(1)}px, 0)`;
            });
        });
    }

    /* ----------------------------------------------------------- HERO SCROLL */
    function heroScroll() {
        const hero = $("[data-hero]");
        if (!hero || REDUCED) return;
        const inner = $("[data-hero-inner]", hero) || hero.firstElementChild;
        onScroll(({ y }) => {
            if (y > vh * 1.1) return;
            const p = clamp(y / (vh * .9));
            inner.style.transform = `translate3d(0, ${(y * .22).toFixed(1)}px, 0) scale(${(1 - p * .07).toFixed(4)})`;
            inner.style.opacity = String(1 - p * 1.05);
        });
    }

    /* ------------------------------------------------ STACK STICKY DI CARD */
    function stack() {
        const wrap = $("[data-stack]");
        if (!wrap) return;
        const cards = $$(".stack-card", wrap);
        if (!cards.length || REDUCED) return;
        onScroll(() => {
            cards.forEach((c, i) => {
                if (i === cards.length - 1) return;
                const next = cards[i + 1];
                const r = next.getBoundingClientRect();
                const start = vh * .9;
                const p = clamp((start - r.top) / (vh * .75));
                c.style.transform = `scale(${(1 - p * .09).toFixed(4)}) translateY(${(-p * 14).toFixed(1)}px)`;
                c.style.filter = `brightness(${(1 - p * .35).toFixed(3)})`;
            });
        });
    }

    /* --------------------------------------- SCROLL ORIZZONTALE ANCORATO */
    function pinned() {
        const pins = $$("[data-pin]");
        if (!pins.length) return;
        pins.forEach((pin) => {
            const track = $("[data-pin-track]", pin);
            const inner = $("[data-pin-inner]", pin);
            if (!track || !inner) return;

            const layout = () => {
                if (vw < 900 || REDUCED) {
                    pin.style.height = "";
                    track.style.transform = "";
                    pin.classList.add("pin-off");
                    return;
                }
                pin.classList.remove("pin-off");
                const dist = Math.max(0, track.scrollWidth - vw + parseFloat(getComputedStyle(track).paddingRight || 0));
                pin.dataset.dist = dist;
                pin.style.height = (dist + vh) + "px";
            };

            layout();
            addEventListener("resize", () => { layout(); measure(); }, { passive: true });
            // ricalcola quando le immagini finiscono di caricare
            addEventListener("load", () => { layout(); measure(); });

            onScroll(() => {
                if (pin.classList.contains("pin-off")) return;
                const dist = parseFloat(pin.dataset.dist || 0);
                const r = pin.getBoundingClientRect();
                const p = clamp(-r.top / (pin.offsetHeight - vh));
                track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
                const bar = $("[data-pin-bar]", pin);
                if (bar) bar.style.transform = `scaleX(${p.toFixed(3)})`;
            });
        });
    }

    /* ------------------------------------------------------------- LIGHTBOX */
    function lightbox() {
        const items = $$("[data-lightbox]");
        if (!items.length) return;

        const box = document.createElement("div");
        box.className = "lightbox";
        box.innerHTML = `
            <button class="lightbox__close" aria-label="Chiudi">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
                    <path d="M6 6l12 12M18 6L6 18"/>
                </svg>
            </button>
            <div>
                <img alt="">
                <p class="lightbox__cap"></p>
            </div>`;
        document.body.append(box);
        const img = $("img", box), cap = $(".lightbox__cap", box);

        const open = (src, text) => {
            img.src = src;
            img.alt = text || "";
            cap.textContent = text || "";
            box.classList.add("is-open");
            document.body.classList.add("no-scroll");
        };
        const close = () => {
            box.classList.remove("is-open");
            document.body.classList.remove("no-scroll");
        };

        items.forEach((el) => {
            el.addEventListener("click", (e) => {
                const im = el.matches("img") ? el : $("img", el);
                if (!im) return;
                e.preventDefault();
                // se esiste, apre la versione ad alta risoluzione
                open(im.dataset.full || im.currentSrc || im.src, el.dataset.lightbox || im.alt);
            });
        });

        box.addEventListener("click", (e) => { if (!e.target.closest("img")) close(); });
        addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    }

    /* ------------------------------------------------------------ ACCORDION */
    function accordion() {
        $$("[data-accordion]").forEach((acc) => {
            const items = $$(".acc-item", acc);
            items.forEach((it) => {
                const head = $(".acc-head", it);
                const body = $(".acc-body", it);
                if (!head || !body) return;
                head.addEventListener("click", () => {
                    const open = it.classList.contains("is-open");
                    items.forEach((o) => {
                        o.classList.remove("is-open");
                        const b = $(".acc-body", o);
                        if (b) b.style.maxHeight = "";
                        const h = $(".acc-head", o);
                        if (h) h.setAttribute("aria-expanded", "false");
                    });
                    if (!open) {
                        it.classList.add("is-open");
                        body.style.maxHeight = body.scrollHeight + "px";
                        head.setAttribute("aria-expanded", "true");
                    }
                });
            });
        });
    }

    /* ------------------------------------------------------------- TO TOP */
    function toTop() {
        const btn = $(".to-top");
        if (!btn) return;
        onScroll(({ y }) => btn.classList.toggle("is-visible", y > vh * 1.2));
        btn.addEventListener("click", () => scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }));
    }

    /* ------------------------------------------------------- ANCORE FLUIDE */
    function anchors() {
        document.addEventListener("click", (e) => {
            const a = e.target.closest('a[href^="#"]:not([href="#"])');
            if (!a) return;
            const t = document.querySelector(a.getAttribute("href"));
            if (!t) return;
            e.preventDefault();
            const top = t.getBoundingClientRect().top + scrollY - 90;
            scrollTo({ top, behavior: REDUCED ? "auto" : "smooth" });
        });
    }

    /* ----------------------------------------------------------- DRAG SCROLL */
    function dragScroll() {
        $$("[data-drag]").forEach((el) => {
            let down = false, sx = 0, sl = 0, moved = false;
            el.addEventListener("pointerdown", (e) => {
                if (e.pointerType === "touch") return;
                down = true; moved = false;
                sx = e.clientX; sl = el.scrollLeft;
                el.classList.add("is-dragging");
            });
            addEventListener("pointerup", () => {
                down = false;
                el.classList.remove("is-dragging");
                setTimeout(() => { moved = false; }, 0);
            });
            el.addEventListener("pointermove", (e) => {
                if (!down) return;
                const dx = e.clientX - sx;
                if (Math.abs(dx) > 5) moved = true;
                el.scrollLeft = sl - dx;
            });
            el.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
        });
    }

    /* ------------------------------------------------------------------ BOOT */
    let started = false;
    function start() {
        if (started) return;
        started = true;
        measure();
        reveals();
        highlightText();
        marquees();
        tilt();
        magnetic();
        counters();
        parallax();
        heroScroll();
        stack();
        pinned();
        lightbox();
        accordion();
        toTop();
        dragScroll();
        tick();
    }

    function init() {
        cursor();
        aura();
        progressBar();
        navbar();
        ripple();
        anchors();
        loader();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    // ricalcolo dopo il caricamento di font/immagini
    addEventListener("load", () => { measure(); tick(); });
})();
