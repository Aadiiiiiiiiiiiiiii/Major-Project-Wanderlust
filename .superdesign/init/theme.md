# Theme

## Part 1 — Token summary

**Font:** "IBM Plex Sans", ui-sans-serif, system-ui (weights 400/500/600/700). Base 15px/1.5. Headings semibold, tight tracking. Tabular numbers via `.tnum`.

**Colors (light only):**
- canvas #F7F8FA (page bg) · surface #FFFFFF (cards/nav) · subtle #F2F4F7 (hover, placeholders)
- line #E4E7EC (borders) · line-strong #D0D5DD (input borders)
- ink #101828 (primary text) · ink-2 #344054 · ink-3 #667085 (secondary) · ink-4 #98A2B3 (muted)
- brand #0E5E6F (teal; primary buttons, links) · brand-hover #0B4B59 · brand-tint #EBF4F6 · brand-line
- danger #D92D20 (+hover, tint, line) · success #067647 (+tint) · warning #B54708 (+tint, line)

**Radius:** controls 8px (--radius-control), cards 12px (--radius-card), chips/full pills.
**Shadows:** xs 0 1px 2px rgba(16,24,40,.05); sm; lg; xl (menus/dialogs).
**Spacing:** Tailwind 4px scale. Page container max-w-7xl px-4/sm:px-6/lg:px-8. Buttons h-10 (sm h-8, lg h-11), inputs h-10.
**Breakpoints:** Tailwind defaults sm 640 / md 768 / lg 1024 / xl 1280.
**Motion:** 120–150ms, cubic-bezier(.2,0,0,1); respects prefers-reduced-motion.

## Part 2 — Raw source

### `src/styles/input.css`
Tailwind v4 entry: @theme tokens + @layer base/components/utilities. Compiled to public/css/app.css.

```css
@import "tailwindcss";

@source "../../views";
@source "../../public/js";

/* ------------------------------------------------------------------
   Design tokens
   Neutral surfaces carry the interface; the brand colour is reserved
   for primary actions, links and selection.
------------------------------------------------------------------- */
@theme {
    --color-canvas: #F7F8FA;
    --color-surface: #FFFFFF;
    --color-subtle: #F2F4F7;
    --color-line: #E4E7EC;
    --color-line-strong: #D0D5DD;

    --color-ink: #101828;
    --color-ink-2: #344054;
    --color-ink-3: #667085;
    --color-ink-4: #98A2B3;

    --color-brand: #0E5E6F;
    --color-brand-hover: #0B4B59;
    --color-brand-tint: #EBF4F6;
    --color-brand-line: #B5D6DD;

    --color-danger: #D92D20;
    --color-danger-hover: #B42318;
    --color-danger-tint: #FEF3F2;
    --color-danger-line: #FECDCA;
    --color-success: #067647;
    --color-success-tint: #ECFDF3;
    --color-warning: #B54708;
    --color-warning-tint: #FFFAEB;
    --color-warning-line: #FEDF89;

    --font-sans: "IBM Plex Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;

    --radius-control: 8px;
    --radius-card: 12px;

    --shadow-xs: 0 1px 2px rgb(16 24 40 / 0.05);
    --shadow-sm: 0 1px 3px rgb(16 24 40 / 0.08), 0 1px 2px rgb(16 24 40 / 0.04);
    --shadow-lg: 0 12px 16px -4px rgb(16 24 40 / 0.08), 0 4px 6px -2px rgb(16 24 40 / 0.03);
    --shadow-xl: 0 20px 24px -4px rgb(16 24 40 / 0.08), 0 8px 8px -4px rgb(16 24 40 / 0.03);

    --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}

@layer base {
    html { -webkit-tap-highlight-color: transparent; }
    body {
        @apply bg-canvas text-ink font-sans antialiased;
        font-size: 15px;
        line-height: 1.5;
    }
    h1, h2, h3, h4 { @apply text-ink; letter-spacing: -0.01em; text-wrap: balance; }
    p { text-wrap: pretty; }
    :focus-visible { @apply outline-2 outline-offset-2 outline-brand; }
    ::selection { @apply bg-brand-tint text-ink; }
    .is-hidden { display: none !important; }
    .tnum { font-variant-numeric: tabular-nums; }
    dialog::backdrop { background: rgb(16 24 40 / 0.5); }
}

@layer components {
    /* Buttons: one height scale, one radius */
    .btn {
        @apply inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] px-4
               text-sm font-medium transition-colors duration-150 select-none
               disabled:pointer-events-none disabled:opacity-50;
    }
    .btn-sm { @apply h-8 px-3 text-[13px]; }
    .btn-lg { @apply h-11 px-5 text-[15px]; }
    .btn-primary { @apply bg-brand text-white shadow-[var(--shadow-xs)] hover:bg-brand-hover; }
    .btn-secondary { @apply border border-line-strong bg-surface text-ink-2 shadow-[var(--shadow-xs)] hover:bg-subtle hover:text-ink; }
    .btn-tertiary { @apply text-ink-2 hover:bg-subtle hover:text-ink; }
    .btn-danger { @apply bg-danger text-white shadow-[var(--shadow-xs)] hover:bg-danger-hover; }
    .btn-danger-secondary { @apply border border-danger-line bg-surface text-danger shadow-[var(--shadow-xs)] hover:bg-danger-tint; }
    .link { @apply font-medium text-brand underline-offset-4 hover:underline; }

    /* Forms */
    .field-label { @apply mb-1.5 block text-sm font-medium text-ink-2; }
    .field-hint { @apply mt-1.5 text-[13px] text-ink-3; }
    .field {
        @apply block h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-[15px] text-ink
               shadow-[var(--shadow-xs)] outline-none transition-[border-color,box-shadow] duration-150
               placeholder:text-ink-4 focus:border-brand focus:ring-4 focus:ring-brand/12;
    }
    textarea.field { @apply h-auto py-2.5; }
    select.field { @apply appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23667085' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); }
    .was-validated .field:invalid { @apply border-danger focus:ring-danger/12; }
    .invalid-msg { @apply mt-1.5 hidden text-[13px] text-danger; }
    .was-validated .field:invalid ~ .invalid-msg,
    .was-validated .field-wrap:has(.field:invalid) ~ .invalid-msg,
    .was-validated [data-dropzone]:has(input:invalid) ~ .invalid-msg,
    .was-validated .field-group:has(.field:invalid) .invalid-msg { @apply block; }
    .was-validated [data-dropzone]:has(input:invalid) { @apply border-danger; }

    /* Surfaces */
    .panel { @apply rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-xs)]; }
    .panel-header { @apply border-b border-line px-6 py-4; }
    .panel-footer { @apply flex items-center justify-end gap-3 border-t border-line bg-canvas/60 px-6 py-3.5 rounded-b-[var(--radius-card)]; }

    .badge { @apply inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-xs font-medium text-ink-2; }

    /* Switch */
    .switch { @apply relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full bg-line-strong transition-colors duration-150; }
    .switch::after {
        content: ""; @apply absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-[var(--shadow-sm)] transition-transform duration-150;
    }
    .peer:checked + .switch { @apply bg-brand; }
    .peer:checked + .switch::after { transform: translateX(1rem); }
    .peer:focus-visible + .switch { @apply outline-2 outline-offset-2 outline-brand; }

    /* Category filter chips */
    .chip {
        @apply inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-ink-2
               transition-colors duration-150 hover:border-line-strong hover:text-ink;
    }
    .chip[aria-current="page"] { @apply border-ink bg-ink text-white; }

    /* Star rating input (reverse order so ~ targets lower stars) */
    .star-input { @apply inline-flex flex-row-reverse justify-end gap-0.5; }
    .star-input input { @apply sr-only; }
    .star-input label { @apply cursor-pointer rounded p-0.5 text-line-strong transition-colors duration-100; }
    .star-input label svg { @apply h-6 w-6 fill-current; }
    .star-input label:hover, .star-input label:hover ~ label, .star-input input:checked ~ label { @apply text-ink; }
    .star-input input:focus-visible + label { @apply outline-2 outline-offset-1 outline-brand; }

    /* Toasts */
    .toast { animation: toast-in 220ms var(--ease-standard) both; }
    .toast.is-leaving { animation: toast-out 160ms ease-in both; }

    /* Password checklist */
    .rule { @apply flex items-center gap-2 text-[13px] text-ink-3; }
    .rule .rule-icon { @apply grid h-4 w-4 shrink-0 place-items-center rounded-full border border-line-strong text-transparent transition-colors duration-150; }
    .rule.is-met { @apply text-ink-2; }
    .rule.is-met .rule-icon { @apply border-success bg-success text-white; }
    .strength-bar { @apply h-1 flex-1 rounded-full bg-line transition-colors duration-200; }

    /* Settings navigation (uses tab semantics) */
    .tab {
        @apply flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-left text-sm font-medium text-ink-3
               transition-colors duration-150 hover:bg-subtle hover:text-ink;
    }
    .tab[aria-selected="true"] { @apply bg-subtle text-ink; }

    .prose-legal h2 { @apply mt-8 mb-2 text-lg font-semibold; }
    .prose-legal p { @apply mb-3 leading-relaxed text-ink-2; }
}

@layer utilities {
    .scrollbar-none { scrollbar-width: none; }
    .scrollbar-none::-webkit-scrollbar { display: none; }
    .spinner { animation: spin 0.7s linear infinite; }
}

@keyframes spin { to { transform: rotate(360deg); } }
@keyframes toast-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
@keyframes toast-out { to { opacity: 0; transform: translateY(-4px); } }

@media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
    }
}
```
