/* Wanderlust client script. Loaded with `defer`; no inline scripts (strict CSP). */
(function () {
    "use strict";

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    /* ---------- Icons ---------- */
    function renderIcons() {
        if (window.lucide) {
            window.lucide.createIcons({ attrs: { "stroke-width": 1.75 } });
        }
    }
    renderIcons();

    /* ---------- Toasts ---------- */
    function dismissToast(toast) {
        if (!toast || toast.classList.contains("is-leaving")) return;
        toast.classList.add("is-leaving");
        toast.addEventListener("animationend", () => toast.remove(), { once: true });
        setTimeout(() => toast.remove(), 400);
    }
    $$("[data-toast]").forEach((toast) => {
        $("[data-toast-close]", toast)?.addEventListener("click", () => dismissToast(toast));
        if (!toast.hasAttribute("data-toast-sticky")) {
            let timer = setTimeout(() => dismissToast(toast), 5000);
            toast.addEventListener("mouseenter", () => clearTimeout(timer));
            toast.addEventListener("mouseleave", () => { timer = setTimeout(() => dismissToast(toast), 2500); });
        }
    });

    /* ---------- User menu ---------- */
    $$("[data-menu]").forEach((menu) => {
        const button = $("[data-menu-button]", menu);
        const panel = $("[data-menu-panel]", menu);
        const chevron = $("[data-menu-chevron]", menu);
        const setOpen = (open) => {
            panel.classList.toggle("is-hidden", !open);
            button.setAttribute("aria-expanded", String(open));
            chevron?.classList.toggle("rotate-180", open);
            if (open) panel.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 120, easing: "cubic-bezier(.2,0,0,1)" });
        };
        button.addEventListener("click", (e) => { e.stopPropagation(); setOpen(panel.classList.contains("is-hidden")); });
        document.addEventListener("click", (e) => { if (!menu.contains(e.target)) setOpen(false); });
        document.addEventListener("keydown", (e) => { if (e.key === "Escape") { setOpen(false); } });
    });

    /* ---------- Mobile nav ---------- */
    const mobileToggle = $("[data-mobile-toggle]");
    if (mobileToggle) {
        const nav = $("#mobile-nav");
        mobileToggle.addEventListener("click", () => {
            const open = nav.classList.toggle("is-hidden") === false;
            mobileToggle.setAttribute("aria-expanded", String(open));
            mobileToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
            $("[data-mobile-icon-open]", mobileToggle)?.classList.toggle("is-hidden", open);
            $("[data-mobile-icon-close]", mobileToggle)?.classList.toggle("is-hidden", !open);
        });
    }

    /* ---------- GST toggle ---------- */
    const gstToggles = $$("[data-gst-toggle]");
    if (gstToggles.length) {
        const fmt = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
        const apply = (on) => {
            gstToggles.forEach((t) => { t.checked = on; });
            $$("[data-price]").forEach((el) => {
                const base = Number(el.dataset.price) || 0;
                el.textContent = fmt(on ? base * 1.18 : base);
            });
            $$("[data-gst-note]").forEach((el) => el.classList.toggle("is-hidden", !on));
            try { localStorage.setItem("wl-gst", on ? "1" : "0"); } catch (_) { /* private mode */ }
        };
        gstToggles.forEach((t) => t.addEventListener("change", () => apply(t.checked)));
        let saved = false;
        try { saved = localStorage.getItem("wl-gst") === "1"; } catch (_) { /* ignore */ }
        if (saved) apply(true);
    }

    /* ---------- Show / hide password ---------- */
    $$("[data-toggle-password]").forEach((btn) => {
        const input = document.getElementById(btn.dataset.togglePassword);
        btn.addEventListener("click", () => {
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            btn.setAttribute("aria-pressed", String(show));
            btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
            $("[data-eye-open]", btn)?.classList.toggle("is-hidden", show);
            $("[data-eye-closed]", btn)?.classList.toggle("is-hidden", !show);
        });
    });

    /* ---------- Password strength (mirrors utils/password.js) ---------- */
    const COMMON = ["password", "password1", "password123", "passw0rd", "p@ssw0rd", "123456", "12345678", "123456789", "qwerty", "qwerty123", "iloveyou", "admin123", "welcome1", "welcome@123", "letmein", "india@123", "wanderlust", "wanderlust@123", "1q2w3e4r", "1qaz2wsx"];
    const COMMON_WORDS = ["password", "passw", "pass", "qwerty", "qwertyuiop", "asdf", "asdfgh", "asdfghjkl", "zxcvbn", "welcome", "admin", "administrator", "letmein", "iloveyou", "india", "wanderlust", "abc", "abcd", "abcdef", "login", "user", "test", "monkey", "dragon", "sunshine", "princess", "football", "cricket", "baseball", "master", "shadow", "superman", "batman", "hello", "secret", "changeme", "summer", "winter", "spring", "autumn", "january", "qazwsx"];
    function evaluate(pw, form) {
        const username = ($("[data-username]", form)?.value || "").toLowerCase();
        const emailName = (($("[data-email]", form)?.value || "").split("@")[0] || "").toLowerCase();
        const lower = pw.toLowerCase();
        const rules = {
            length: pw.length >= 10,
            lower: /[a-z]/.test(pw),
            upper: /[A-Z]/.test(pw),
            number: /[0-9]/.test(pw),
            symbol: /[^A-Za-z0-9]/.test(pw),
            personal: pw.length > 0 && !(username.length >= 3 && lower.includes(username)) && !(emailName.length >= 3 && lower.includes(emailName)),
        };
        const extra = [];
        if (COMMON.includes(lower) || COMMON_WORDS.includes(lower.replace(/[^a-z]/g, ""))) extra.push("This password is too common.");
        if (/(.)\1{3,}/.test(pw)) extra.push("Avoid repeating a character 4 or more times.");
        if (new TextEncoder().encode(pw).length > 72) extra.push("Use 72 characters or fewer.");
        const met = Object.values(rules).filter(Boolean).length;
        let score = 0;
        if (pw.length) score = 1;
        if (met >= 4) score = 2;
        if (met === 6 && !extra.length) score = 3;
        if (score === 3 && pw.length >= 14) score = 4;
        return { rules, extra, score, ok: met === 6 && extra.length === 0 };
    }
    const LEVELS = [
        { label: "Strength", color: "" },
        { label: "Weak", color: "bg-danger" },
        { label: "Fair", color: "bg-warning" },
        { label: "Strong", color: "bg-success" },
        { label: "Very strong", color: "bg-success" },
    ];
    $$("[data-strength-input]").forEach((input) => {
        const form = input.form;
        const box = $(`[data-strength-for="${input.id}"]`);
        const bars = $$(".strength-bar", box);
        const label = $("[data-strength-label]", box);
        const update = () => {
            const r = evaluate(input.value, form);
            Object.entries(r.rules).forEach(([key, ok]) => $(`[data-rule="${key}"]`, box)?.classList.toggle("is-met", ok));
            bars.forEach((bar, i) => {
                bar.classList.remove("bg-danger", "bg-warning", "bg-success");
                if (i < r.score && LEVELS[r.score].color) bar.classList.add(LEVELS[r.score].color);
            });
            label.textContent = r.extra.length ? r.extra.join(" ") : LEVELS[r.score].label;
            label.classList.toggle("text-danger", r.extra.length > 0);
            input.setCustomValidity(input.value && !r.ok ? "Password doesn't meet the rules" : "");
        };
        input.addEventListener("input", update);
        $$("[data-username],[data-email]", form).forEach((el) => el.addEventListener("input", update));
        if (input.value) update();
    });

    /* ---------- Confirm-password match ---------- */
    $$("[data-match-for]").forEach((confirm) => {
        const original = document.getElementById(confirm.dataset.matchFor);
        const status = confirm.closest("div").parentElement.querySelector("[data-match-status]");
        const update = () => {
            if (!confirm.value) {
                status.classList.add("hidden"); status.classList.remove("flex");
                confirm.setCustomValidity("");
                return;
            }
            const match = confirm.value === original.value;
            confirm.setCustomValidity(match ? "" : "Passwords don't match");
            status.classList.remove("hidden"); status.classList.add("flex");
            status.classList.remove("text-success", "text-danger");
            status.classList.add(match ? "text-success" : "text-danger");
            status.textContent = match ? "Passwords match" : "Passwords don't match yet";
        };
        confirm.addEventListener("input", update);
        original.addEventListener("input", update);
    });

    /* ---------- Bootstrap-style validation + loading state ---------- */
    $$("form.needs-validation, form[data-loading-form]").forEach((form) => {
        form.addEventListener("submit", (e) => {
            if (form.classList.contains("needs-validation") && !form.checkValidity()) {
                e.preventDefault();
                e.stopPropagation();
                form.classList.add("was-validated");
                const firstBad = form.querySelector(":invalid:not(fieldset)");
                firstBad?.focus({ preventScroll: false });
                return;
            }
            form.classList.add("was-validated");
            if (form.hasAttribute("data-loading-form") && !e.defaultPrevented) {
                const btn = form.querySelector("button:not([type=button])");
                if (btn && !btn.disabled) {
                    btn.disabled = true;
                    btn.dataset.label = btn.innerHTML;
                    btn.innerHTML = '<svg class="spinner h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".25" stroke-width="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><span>Please wait…</span>';
                }
            }
        });
    });
    // Restore buttons when the page is shown from the back/forward cache.
    window.addEventListener("pageshow", (e) => {
        if (!e.persisted) return;
        $$("button[data-label]").forEach((b) => { b.innerHTML = b.dataset.label; b.disabled = false; });
    });

    /* ---------- Listing image preview ---------- */
    const MAX_BYTES = 5 * 1024 * 1024;
    $$("[data-image-input]").forEach((input) => {
        const zone = input.closest("[data-dropzone]");
        const preview = $("[data-image-preview]", zone);
        const empty = $("[data-image-empty]", zone);
        const change = $("[data-image-change]", zone);
        const name = zone.parentElement.querySelector("[data-image-name]");
        input.addEventListener("change", () => {
            const file = input.files && input.files[0];
            if (!file) return;
            if (file.size > MAX_BYTES) {
                input.value = "";
                name.textContent = "That photo is over 5 MB. Choose a smaller one.";
                name.classList.add("text-danger");
                return;
            }
            name.classList.remove("text-danger");
            name.textContent = file.name;
            preview.src = URL.createObjectURL(file);
            preview.classList.remove("is-hidden");
            empty?.classList.add("is-hidden");
            change?.classList.remove("is-hidden");
            preview.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
        });
        ["dragenter", "dragover"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("border-brand", "bg-brand-tint"); }));
        ["dragleave", "drop"].forEach((ev) => zone.addEventListener(ev, () => zone.classList.remove("border-brand", "bg-brand-tint")));
        zone.addEventListener("drop", (e) => {
            e.preventDefault();
            if (e.dataTransfer.files.length) {
                input.files = e.dataTransfer.files;
                input.dispatchEvent(new Event("change"));
            }
        });
    });

    /* ---------- Avatar picker ---------- */
    const avatarForm = $("[data-avatar-form]");
    if (avatarForm) {
        const input = $("[data-avatar-input]", avatarForm);
        const frame = $("[data-avatar-frame]", avatarForm);
        const actions = $("[data-avatar-actions]", avatarForm);
        const original = frame.innerHTML;
        input.addEventListener("change", () => {
            const file = input.files && input.files[0];
            if (!file) return;
            if (file.size > MAX_BYTES) {
                alert("That photo is over 5 MB. Choose a smaller one.");
                input.value = "";
                return;
            }
            const img = document.createElement("img");
            img.src = URL.createObjectURL(file);
            img.alt = "";
            img.className = "h-16 w-16 rounded-full object-cover";
            frame.replaceChildren(img);
            img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
            actions.classList.remove("is-hidden");
        });
        $("[data-avatar-cancel]", avatarForm).addEventListener("click", () => {
            input.value = "";
            frame.innerHTML = original;
            actions.classList.add("is-hidden");
        });
    }

    /* ---------- Confirm dialogs ---------- */
    const dialog = $("#confirm-dialog");
    if (dialog && typeof dialog.showModal === "function") {
        let pending = null;
        $$("form[data-confirm]").forEach((form) => {
            form.addEventListener("submit", (e) => {
                if (form.dataset.confirmed === "1") return;
                e.preventDefault();
                pending = form;
                $("[data-confirm-title]", dialog).textContent = form.dataset.confirm;
                $("[data-confirm-body]", dialog).textContent = form.dataset.confirmBody || "This can't be undone.";
                $("[data-confirm-ok]", dialog).textContent = form.dataset.confirmOk || "Delete";
                dialog.showModal();
                dialog.animate([{ opacity: 0, transform: "scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 150, easing: "cubic-bezier(.2,0,0,1)" });
            });
        });
        $("[data-confirm-cancel]", dialog).addEventListener("click", () => dialog.close());
        $("[data-confirm-ok]", dialog).addEventListener("click", () => {
            if (!pending) return;
            pending.dataset.confirmed = "1";
            dialog.close();
            pending.requestSubmit ? pending.requestSubmit() : pending.submit();
        });
        dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    }

    /* ---------- Profile tabs (hash-driven) ---------- */
    const tabs = $("[data-tabs]");
    if (tabs) {
        const names = $$("[data-tab]", tabs).map((t) => t.dataset.tab);
        const select = (name, focus) => {
            if (!names.includes(name)) name = names[0];
            $$("[data-tab]", tabs).forEach((t) => {
                const on = t.dataset.tab === name;
                t.setAttribute("aria-selected", String(on));
                t.tabIndex = on ? 0 : -1;
                if (on && focus) t.focus();
            });
            $$("[data-panel]", tabs).forEach((p) => {
                const on = p.dataset.panel === name;
                p.classList.toggle("is-hidden", !on);
                
            });
        };
        $$("[data-tab]", tabs).forEach((t, i, all) => {
            t.addEventListener("click", () => { history.replaceState(null, "", "#" + t.dataset.tab); select(t.dataset.tab); });
            t.addEventListener("keydown", (e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const next = all[(i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length];
                history.replaceState(null, "", "#" + next.dataset.tab);
                select(next.dataset.tab, true);
            });
        });
        window.addEventListener("hashchange", () => select(location.hash.slice(1)));
        select(location.hash.slice(1));
    }

    /* ---------- Collapsible panels (mobile filters) ---------- */
    $$("[data-collapse-toggle]").forEach((btn) => {
        const target = document.getElementById(btn.dataset.collapseToggle);
        if (!target) return;
        btn.addEventListener("click", () => {
            const open = target.classList.toggle("hidden") === false;
            btn.setAttribute("aria-expanded", String(open));
        });
    });

    /* ---------- Filters: apply sort immediately ---------- */
    $$("[data-autosubmit]").forEach((el) => el.addEventListener("change", () => el.form && el.form.requestSubmit()));

    /* ---------- Character counters ---------- */
    $$("[data-counter]").forEach((el) => {
        const out = document.querySelector('[data-counter-for="' + el.id + '"]');
        const max = Number(el.getAttribute("maxlength"));
        const update = () => { if (out) out.textContent = el.value.length.toLocaleString("en-IN") + " / " + max.toLocaleString("en-IN"); };
        el.addEventListener("input", update);
        update();
    });

    /* ---------- Rating breakdown bars (width set here, not inline, for CSP) ---------- */
    $$("[data-bar-width]").forEach((el) => { el.style.width = Math.max(0, Math.min(100, Number(el.dataset.barWidth))) + "%"; });

    /* ---------- Misc ---------- */
    $$("[data-back]").forEach((b) => b.addEventListener("click", () => (history.length > 1 ? history.back() : (location.href = "/listings"))));
})();
