# Components

Stack: Express 4 server-rendered **EJS** views (ejs-mate layouts), **Tailwind CSS v4** (@tailwindcss/cli, tokens in `src/styles/input.css` via `@theme`), **Lucide** icons (`<i data-lucide="name">` replaced client-side, stroke-width 1.75), vanilla JS in `public/js/app.js` (data-attribute hooks). No React/Vue. Font: IBM Plex Sans (Google Fonts). Currency INR (₹), 18% GST.

Shared UI primitives are (a) CSS component classes in the Tailwind `@layer components` block of `src/styles/input.css` (see theme.md: `.btn`, `.btn-primary|secondary|tertiary|danger|danger-secondary`, `.btn-sm|lg`, `.field`, `.field-label`, `.field-hint`, `.invalid-msg`, `.panel`, `.panel-header`, `.panel-footer`, `.badge`, `.chip`, `.switch`, `.tab`, `.toast`, `.rule`, `.strength-bar`, `.star-input`, `.link`) and (b) EJS partials below.

### `views/includes/logo.ejs`
Brand mark (teal rounded square with compass) + wordmark.

```html
<a href="/listings" class="flex shrink-0 items-center gap-2.5" aria-label="Wanderlust home">
    <span class="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white">
        <svg viewBox="0 0 24 24" class="h-[18px] w-[18px]" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".45" stroke-width="1.6"/><path d="M12 5.5 14.6 12 12 18.5 9.4 12Z" fill="currentColor"/></svg>
    </span>
    <span class="text-[17px] font-semibold tracking-tight text-ink">Wanderlust</span>
</a>
```

### `views/includes/avatar.ejs`
User avatar: photo or initials circle. Params: user, size classes.

```html
<% if (user && user.avatar && user.avatar.url) { %>
<img src="<%= user.avatar.url %>" alt="" class="<%= size %> shrink-0 rounded-full object-cover ring-1 ring-ink/5" loading="lazy" decoding="async">
<% } else { %>
<span class="<%= size %> grid shrink-0 place-items-center rounded-full bg-subtle font-semibold text-ink-2 ring-1 ring-line" aria-hidden="true"><%= ((user && user.username) || "?").slice(0, 2).toUpperCase() %></span>
<% } %>
```

### `views/includes/categories.ejs`
Category chips (mode nav, preserves filters) or radio-card picker grid (mode picker).

```html
<%
const CATEGORY_META = [
    { key: "trending", label: "Trending", icon: "trending-up" },
    { key: "rooms", label: "Rooms", icon: "bed-double" },
    { key: "iconic-cities", label: "Iconic cities", icon: "building-2" },
    { key: "mountains", label: "Mountains", icon: "mountain" },
    { key: "castles", label: "Castles", icon: "castle" },
    { key: "pools", label: "Pools", icon: "waves" },
    { key: "camping", label: "Camping", icon: "tent" },
    { key: "farms", label: "Farms", icon: "tractor" },
    { key: "arctic", label: "Arctic", icon: "snowflake" },
    { key: "domes", label: "Domes", icon: "landmark" },
    { key: "boats", label: "Boats", icon: "sailboat" },
];
%>
<% if (mode === "nav") {
    const href = (cat) => { const s = new URLSearchParams(); if (q) s.set("q", q); if (cat) s.set("category", cat); if (sort && sort !== "newest") s.set("sort", sort); if (minPrice !== null) s.set("minPrice", minPrice); if (maxPrice !== null) s.set("maxPrice", maxPrice); const str = s.toString(); return "/listings" + (str ? "?" + str : ""); };
%>
<nav class="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0" aria-label="Categories">
    <ul class="flex min-w-max gap-2">
        <li><a href="<%= href('') %>" class="chip" <%- !category ? 'aria-current="page"' : '' %>>All</a></li>
        <% for (const c of CATEGORY_META) { %>
        <li>
            <a href="<%= href(c.key) %>" class="chip" <%- category === c.key ? 'aria-current="page"' : '' %>>
                <i data-lucide="<%= c.icon %>" class="h-4 w-4"></i><%= c.label %>
            </a>
        </li>
        <% } %>
    </ul>
</nav>
<% } else { %>
<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
    <label class="cursor-pointer">
        <input type="radio" name="listing[category]" value="" class="peer sr-only" <%= !selected ? "checked" : "" %>>
        <span class="flex h-11 items-center gap-2.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink-2 transition-colors peer-checked:border-brand peer-checked:bg-brand-tint peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand hover:border-ink-4">
            <i data-lucide="minus" class="h-4 w-4 text-ink-3"></i>None
        </span>
    </label>
    <% for (const c of CATEGORY_META) { %>
    <label class="cursor-pointer">
        <input type="radio" name="listing[category]" value="<%= c.key %>" class="peer sr-only" <%= selected === c.key ? "checked" : "" %>>
        <span class="flex h-11 items-center gap-2.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink-2 transition-colors peer-checked:border-brand peer-checked:bg-brand-tint peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand hover:border-ink-4">
            <i data-lucide="<%= c.icon %>" class="h-4 w-4 text-ink-3"></i><%= c.label %>
        </span>
    </label>
    <% } %>
</div>
<% } %>
```

### `views/includes/password-field.ejs`
Password input with show/hide toggle, optional strength meter + rule checklist, optional confirm-match status.

```html
<%
// Params: id, name, label, autocomplete, meter (bool), matchFor, invalid, extraLink
%>
<div>
    <div class="mb-1.5 flex items-baseline justify-between gap-2">
        <label for="<%= id %>" class="field-label mb-0"><%= label %></label>
        <% if (typeof extraLink !== "undefined" && extraLink) { %><%- extraLink %><% } %>
    </div>
    <div class="field-wrap relative">
        <input id="<%= id %>" type="password" name="<%= name %>" autocomplete="<%= autocomplete %>" maxlength="200" class="field pr-11" required
               <% if (typeof meter !== "undefined" && meter) { %>minlength="10" data-strength-input aria-describedby="<%= id %>-rules"<% } %>
               <% if (typeof matchFor !== "undefined" && matchFor) { %>data-match-for="<%= matchFor %>"<% } %>>
        <button type="button" class="absolute inset-y-0 right-1 my-auto grid h-8 w-8 place-items-center rounded-md text-ink-4 transition-colors hover:bg-subtle hover:text-ink-2" aria-label="Show password" aria-pressed="false" data-toggle-password="<%= id %>">
            <i data-lucide="eye" class="h-4 w-4" data-eye-open></i>
            <i data-lucide="eye-off" class="is-hidden h-4 w-4" data-eye-closed></i>
        </button>
    </div>
    <p class="invalid-msg"><%= typeof invalid !== "undefined" ? invalid : "Enter your password." %></p>
    <% if (typeof matchFor !== "undefined" && matchFor) { %>
    <p class="mt-1.5 hidden items-center gap-1.5 text-[13px]" data-match-status></p>
    <% } %>
    <% if (typeof meter !== "undefined" && meter) { %>
    <div class="mt-3" id="<%= id %>-rules" data-strength-for="<%= id %>">
        <div class="flex items-center gap-3">
            <div class="flex flex-1 gap-1" aria-hidden="true">
                <span class="strength-bar"></span><span class="strength-bar"></span><span class="strength-bar"></span><span class="strength-bar"></span>
            </div>
            <p class="w-24 text-right text-[13px] font-medium text-ink-3" data-strength-label aria-live="polite">Strength</p>
        </div>
        <ul class="mt-3 grid gap-1.5 sm:grid-cols-2">
            <li class="rule" data-rule="length"><span class="rule-icon"><i data-lucide="check" class="h-2.5 w-2.5"></i></span>At least 10 characters</li>
            <li class="rule" data-rule="upper"><span class="rule-icon"><i data-lucide="check" class="h-2.5 w-2.5"></i></span>One uppercase letter</li>
            <li class="rule" data-rule="lower"><span class="rule-icon"><i data-lucide="check" class="h-2.5 w-2.5"></i></span>One lowercase letter</li>
            <li class="rule" data-rule="number"><span class="rule-icon"><i data-lucide="check" class="h-2.5 w-2.5"></i></span>One number</li>
            <li class="rule" data-rule="symbol"><span class="rule-icon"><i data-lucide="check" class="h-2.5 w-2.5"></i></span>One symbol</li>
            <li class="rule" data-rule="personal"><span class="rule-icon"><i data-lucide="check" class="h-2.5 w-2.5"></i></span>Not your username or email</li>
        </ul>
    </div>
    <% } %>
</div>
```

### `views/includes/flash.ejs`
Toast notifications for success/error flash messages.

```html
<div class="pointer-events-none fixed inset-x-0 top-20 z-50 flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6" aria-live="polite">
    <% for (const msg of (success || [])) { %>
    <div class="toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-lg)]" role="status" data-toast>
        <i data-lucide="circle-check" class="mt-0.5 h-5 w-5 shrink-0 text-success"></i>
        <p class="flex-1 text-sm text-ink-2"><%= msg %></p>
        <button type="button" class="-m-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-4 hover:bg-subtle hover:text-ink-2" aria-label="Dismiss" data-toast-close><i data-lucide="x" class="h-4 w-4"></i></button>
    </div>
    <% } %>
    <% for (const msg of (error || [])) { %>
    <div class="toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-card)] border border-danger-line bg-surface p-4 shadow-[var(--shadow-lg)]" role="alert" data-toast data-toast-sticky>
        <i data-lucide="circle-alert" class="mt-0.5 h-5 w-5 shrink-0 text-danger"></i>
        <p class="flex-1 text-sm text-ink-2"><%= msg %></p>
        <button type="button" class="-m-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-4 hover:bg-subtle hover:text-ink-2" aria-label="Dismiss" data-toast-close><i data-lucide="x" class="h-4 w-4"></i></button>
    </div>
    <% } %>
</div>
```

### `views/includes/auth-header.ejs`
Centered logo + heading + sub-copy for auth pages.

```html
<div class="flex flex-col items-center text-center">
    <%- include("logo.ejs") %>
    <h1 class="mt-8 text-2xl font-semibold"><%= heading %></h1>
    <% if (typeof sub !== "undefined" && sub) { %><p class="mt-2 text-sm text-ink-3"><%- sub %></p><% } %>
</div>
```

### `views/includes/auth-footer.ejs`
Small link row under auth cards.

```html
<p class="mt-10 text-center text-[13px] text-ink-4">
    <a href="/listings" class="hover:text-ink-2">Explore stays</a>
    <span class="mx-2" aria-hidden="true">|</span>
    <a href="/privacy" class="hover:text-ink-2">Privacy</a>
    <span class="mx-2" aria-hidden="true">|</span>
    <a href="/terms" class="hover:text-ink-2">Terms</a>
</p>
```
