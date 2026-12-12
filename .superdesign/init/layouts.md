# Layouts

Stack: Express 4 server-rendered **EJS** views (ejs-mate layouts), **Tailwind CSS v4** (@tailwindcss/cli, tokens in `src/styles/input.css` via `@theme`), **Lucide** icons (`<i data-lucide="name">` replaced client-side, stroke-width 1.75), vanilla JS in `public/js/app.js` (data-attribute hooks). No React/Vue. Font: IBM Plex Sans (Google Fonts). Currency INR (₹), 18% GST.

Every page renders inside `views/layouts/boilerplate.ejs` (`<%- body %>` inside `<main>`). Auth pages (/login, /signup, /forgot-password*, /reset-password/*) hide the navbar and footer.

### `views/layouts/boilerplate.ejs`
App shell: head, fonts, navbar, weak-password banner, flash toasts, main, footer, confirm dialog, scripts.

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light">
    <meta name="theme-color" content="#FFFFFF">
    <meta name="description" content="Find and host stays across India and around the world on Wanderlust.">
    <title><%= title ? `${title} · Wanderlust` : "Wanderlust" %></title>
    <link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/css/app.css">
    <script src="/vendor/lucide/lucide.min.js" defer></script>
    <script src="/js/app.js" defer></script>
</head>
<% const isAuthPage = ["/login", "/signup", "/forgot-password", "/forgot-password/sent"].includes(currentPath) || String(currentPath || "").startsWith("/reset-password/"); %>
<body class="flex min-h-screen flex-col">
    <a href="#main" class="sr-only z-50 rounded-md bg-ink px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>

    <% if (!isAuthPage) { %>
        <%- include("../includes/navbar.ejs") %>
    <% } %>

    <% if (currUser && currUser.weakPassword && currentPath !== "/profile") { %>
    <div class="border-b border-warning-line bg-warning-tint">
        <div class="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 text-sm sm:px-6 lg:px-8">
            <i data-lucide="shield-alert" class="h-4 w-4 shrink-0 text-warning"></i>
            <p class="flex-1 text-ink-2"><span class="font-medium text-ink">Password update required.</span> Your password doesn't meet the current security policy.</p>
            <a href="/profile#security" class="shrink-0 font-medium text-warning underline-offset-4 hover:underline">Update password</a>
        </div>
    </div>
    <% } %>

    <%- include("../includes/flash.ejs") %>

    <main id="main" class="flex-1">
        <%- body %>
    </main>

    <% if (!isAuthPage) { %>
        <%- include("../includes/footer.ejs") %>
    <% } %>

    <dialog id="confirm-dialog" class="m-auto w-[min(92vw,25rem)] rounded-[var(--radius-card)] border border-line bg-surface p-0 text-ink shadow-[var(--shadow-xl)]" aria-labelledby="confirm-title">
        <div class="p-6">
            <div class="mb-4 grid h-10 w-10 place-items-center rounded-full bg-danger-tint text-danger">
                <i data-lucide="triangle-alert" class="h-5 w-5"></i>
            </div>
            <h2 id="confirm-title" class="text-lg font-semibold" data-confirm-title>Are you sure?</h2>
            <p class="mt-1.5 text-sm text-ink-3" data-confirm-body>This can't be undone.</p>
        </div>
        <div class="flex justify-end gap-3 border-t border-line px-6 py-4">
            <button type="button" class="btn btn-secondary" data-confirm-cancel>Cancel</button>
            <button type="button" class="btn btn-danger" data-confirm-ok>Delete</button>
        </div>
    </dialog>
</body>
</html>
```

### `views/includes/navbar.ejs`
Sticky top bar (h-16, max-w-7xl): logo, Explore / Host a place links, search field, Log in / Sign up or avatar menu, mobile menu.

```html
<header class="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
    <nav class="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8" aria-label="Main">
        <%- include("logo.ejs") %>

        <div class="hidden items-center gap-1 md:flex">
            <a href="/listings" class="rounded-md px-3 py-2 text-sm font-medium <%= currentPath === '/listings' ? 'text-ink' : 'text-ink-3 hover:text-ink' %>">Explore</a>
            <a href="/listings/new" class="rounded-md px-3 py-2 text-sm font-medium <%= currentPath === '/listings/new' ? 'text-ink' : 'text-ink-3 hover:text-ink' %>">Host a place</a>
        </div>

        <form action="/listings" method="GET" role="search" class="ml-auto hidden w-full max-w-xs lg:block">
            <label for="nav-search" class="sr-only">Search stays</label>
            <div class="relative">
                <i data-lucide="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4"></i>
                <input id="nav-search" name="q" type="search" maxlength="80" placeholder="Search destinations" value="<%= typeof q === 'string' ? q : '' %>"
                       class="field h-9 pl-9 text-sm shadow-none">
            </div>
        </form>

        <div class="ml-auto hidden items-center gap-2 md:flex lg:ml-0">
            <% if (!currUser) { %>
                <a href="/login" class="btn btn-tertiary btn-sm">Log in</a>
                <a href="/signup" class="btn btn-primary btn-sm">Sign up</a>
            <% } else { %>
                <div class="relative" data-menu>
                    <button type="button" class="flex items-center gap-2 rounded-full p-0.5 pr-2 transition-colors hover:bg-subtle" aria-haspopup="menu" aria-expanded="false" data-menu-button>
                        <%- include("avatar.ejs", { user: currUser, size: "h-8 w-8 text-xs" }) %>
                        <i data-lucide="chevron-down" class="h-4 w-4 text-ink-3 transition-transform duration-150" data-menu-chevron></i>
                        <span class="sr-only">Account menu</span>
                    </button>
                    <div class="is-hidden absolute right-0 mt-2 w-64 origin-top-right rounded-[var(--radius-card)] border border-line bg-surface py-1.5 shadow-[var(--shadow-lg)]" role="menu" data-menu-panel>
                        <div class="flex items-center gap-3 px-4 py-2.5">
                            <%- include("avatar.ejs", { user: currUser, size: "h-9 w-9 text-xs" }) %>
                            <div class="min-w-0">
                                <p class="truncate text-sm font-semibold"><%= currUser.username %></p>
                                <p class="truncate text-[13px] text-ink-3"><%= currUser.email %></p>
                            </div>
                        </div>
                        <div class="my-1.5 h-px bg-line"></div>
                        <a href="/profile" role="menuitem" class="flex items-center gap-3 px-4 py-2 text-sm text-ink-2 hover:bg-subtle hover:text-ink"><i data-lucide="user-round" class="h-4 w-4 text-ink-3"></i>Profile</a>
                        <a href="/profile#listings" role="menuitem" class="flex items-center gap-3 px-4 py-2 text-sm text-ink-2 hover:bg-subtle hover:text-ink"><i data-lucide="building" class="h-4 w-4 text-ink-3"></i>My listings</a>
                        <a href="/profile#security" role="menuitem" class="flex items-center gap-3 px-4 py-2 text-sm text-ink-2 hover:bg-subtle hover:text-ink"><i data-lucide="shield" class="h-4 w-4 text-ink-3"></i>Security</a>
                        <div class="my-1.5 h-px bg-line"></div>
                        <form action="/logout" method="POST">
                            <input type="hidden" name="_csrf" value="<%= csrfToken %>">
                            <button role="menuitem" class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-ink-2 hover:bg-subtle hover:text-ink"><i data-lucide="log-out" class="h-4 w-4 text-ink-3"></i>Log out</button>
                        </form>
                    </div>
                </div>
            <% } %>
        </div>

        <button type="button" class="ml-auto grid h-9 w-9 place-items-center rounded-md text-ink-2 hover:bg-subtle md:hidden" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav" data-mobile-toggle>
            <i data-lucide="menu" class="h-5 w-5" data-mobile-icon-open></i>
            <i data-lucide="x" class="is-hidden h-5 w-5" data-mobile-icon-close></i>
        </button>
    </nav>

    <div id="mobile-nav" class="is-hidden border-t border-line bg-surface px-4 pb-4 pt-3 md:hidden">
        <form action="/listings" method="GET" role="search" class="mb-3">
            <label for="m-search" class="sr-only">Search stays</label>
            <div class="relative">
                <i data-lucide="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4"></i>
                <input id="m-search" name="q" type="search" maxlength="80" placeholder="Search destinations" class="field pl-9">
            </div>
        </form>
        <div class="flex flex-col text-sm font-medium text-ink-2">
            <a href="/listings" class="rounded-md px-3 py-2.5 hover:bg-subtle">Explore</a>
            <a href="/listings/new" class="rounded-md px-3 py-2.5 hover:bg-subtle">Host a place</a>
            <% if (!currUser) { %>
                <div class="mt-3 grid grid-cols-2 gap-2">
                    <a href="/login" class="btn btn-secondary">Log in</a>
                    <a href="/signup" class="btn btn-primary">Sign up</a>
                </div>
            <% } else { %>
                <a href="/profile" class="rounded-md px-3 py-2.5 hover:bg-subtle">Profile</a>
                <a href="/profile#security" class="rounded-md px-3 py-2.5 hover:bg-subtle">Security</a>
                <form action="/logout" method="POST">
                    <input type="hidden" name="_csrf" value="<%= csrfToken %>">
                    <button class="w-full rounded-md px-3 py-2.5 text-left hover:bg-subtle">Log out</button>
                </form>
            <% } %>
        </div>
    </div>
</header>
```

### `views/includes/footer.ejs`
4-column footer (brand blurb, Guests, Hosts, Company) + copyright row.

```html
<footer class="mt-24 border-t border-line bg-surface">
    <div class="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8">
        <div>
            <%- include("logo.ejs") %>
            <p class="mt-3 max-w-xs text-sm text-ink-3">Homes, cabins and city stays from independent hosts across India and around the world.</p>
        </div>
        <div>
            <h2 class="text-sm font-semibold">Guests</h2>
            <ul class="mt-3 space-y-2 text-sm text-ink-3">
                <li><a href="/listings" class="hover:text-ink">Explore stays</a></li>
                <li><a href="/listings?sort=rating" class="hover:text-ink">Top rated</a></li>
                <li><a href="/signup" class="hover:text-ink">Create an account</a></li>
            </ul>
        </div>
        <div>
            <h2 class="text-sm font-semibold">Hosts</h2>
            <ul class="mt-3 space-y-2 text-sm text-ink-3">
                <li><a href="/listings/new" class="hover:text-ink">List a place</a></li>
                <li><a href="/profile#listings" class="hover:text-ink">Manage listings</a></li>
            </ul>
        </div>
        <div>
            <h2 class="text-sm font-semibold">Company</h2>
            <ul class="mt-3 space-y-2 text-sm text-ink-3">
                <li><a href="/privacy" class="hover:text-ink">Privacy</a></li>
                <li><a href="/terms" class="hover:text-ink">Terms</a></li>
            </ul>
        </div>
    </div>
    <div class="border-t border-line">
        <div class="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-[13px] text-ink-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>&copy; <%= new Date().getFullYear() %> Wanderlust Private Limited. All rights reserved.</p>
            <p>Prices shown in INR. GST applies at 18%.</p>
        </div>
    </div>
</footer>
```
