// End-to-end security & flow checks against a running dev server (npm run dev:memory).
//   node tests/smoke.js [baseUrl] [serverLogFile]
// The log file is used to read password-reset links, which the mailer prints when SMTP
// credentials aren't configured.
const fs = require("fs");

const BASE = process.argv[2] || "http://localhost:8080";
const LOG = process.argv[3];

let passed = 0, failed = 0;
function check(name, cond, detail = "") {
    if (cond) { passed++; console.log(`  ✔ ${name}`); }
    else { failed++; console.log(`  ✘ ${name}${detail ? `  (${detail})` : ""}`); }
}

class Client {
    constructor() { this.cookies = {}; }
    cookieHeader() { return Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join("; "); }
    store(res) {
        for (const c of res.headers.getSetCookie?.() || []) {
            const [pair] = c.split(";");
            const i = pair.indexOf("=");
            this.cookies[pair.slice(0, i)] = pair.slice(i + 1);
        }
    }
    async req(method, path, { form, headers = {}, follow = false } = {}) {
        const opts = { method, redirect: "manual", headers: { cookie: this.cookieHeader(), ...headers } };
        if (form) {
            opts.body = new URLSearchParams(form).toString();
            opts.headers["content-type"] = "application/x-www-form-urlencoded";
        }
        const res = await fetch(BASE + path, opts);
        this.store(res);
        const text = await res.text();
        const out = { status: res.status, location: res.headers.get("location"), text, headers: res.headers };
        if (follow && out.location && out.status >= 300 && out.status < 400) {
            return this.req("GET", out.location.startsWith("http") ? new URL(out.location).pathname : out.location, { follow: true });
        }
        return out;
    }
    get(p, o) { return this.req("GET", p, o); }
    post(p, form, o = {}) { return this.req("POST", p, { ...o, form }); }
    async csrf(path = "/login") {
        const r = await this.get(path);
        const m = r.text.match(/name="_csrf" value="([a-f0-9]+)"/);
        return m && m[1];
    }
}

function lastResetLink(username) {
    const log = fs.readFileSync(LOG, "utf8");
    const re = new RegExp(`${username}: (http\\S+/reset-password/[a-f0-9]{64})`, "g");
    const all = [...log.matchAll(re)];
    return all.length ? new URL(all[all.length - 1][1]).pathname : null;
}

(async () => {
    const STRONG = "Coastal#Breeze2026";

    console.log("\nSecurity headers");
    {
        const r = await new Client().get("/listings");
        const h = r.headers;
        check("200 on /listings", r.status === 200);
        check("Content-Security-Policy set", /script-src 'self'/.test(h.get("content-security-policy") || ""));
        check("X-Frame-Options / frame-ancestors", (h.get("x-frame-options") || "").length > 0);
        check("X-Content-Type-Options nosniff", h.get("x-content-type-options") === "nosniff");
        check("X-Powered-By removed", !h.get("x-powered-by"));
        check("No session cookie for anonymous browsing", !(h.getSetCookie?.() || []).some((c) => c.startsWith("wl.sid")));
        check("Referrer-Policy set", !!h.get("referrer-policy"));
    }

    console.log("\nPages render");
    for (const p of ["/listings", "/listings?q=goa", "/listings?category=mountains", "/login", "/signup", "/forgot-password", "/privacy", "/terms"]) {
        const r = await new Client().get(p);
        check(`GET ${p} → 200`, r.status === 200, `got ${r.status}`);
    }
    {
        const r = await new Client().get("/listings/not-an-id");
        check("Invalid ObjectId → 404 page, not 500", r.status === 404, `got ${r.status}`);
        const r2 = await new Client().get("/nope");
        check("Unknown route → 404", r2.status === 404);
        const r3 = await new Client().get("/listings?q=%28%28a%2B%29%2B%29%2B%24");
        check("Regex characters in search are escaped (no 500)", r3.status === 200, `got ${r3.status}`);
    }

    console.log("\nCSRF");
    {
        const c = new Client();
        await c.csrf("/login");
        const r = await c.post("/login", { username: "testhost", password: "Test#Host2026!" });
        check("POST without CSRF token → 403", r.status === 403, `got ${r.status}`);
        const r2 = await c.post("/login", { username: "testhost", password: "Test#Host2026!", _csrf: "deadbeef" });
        check("POST with wrong CSRF token → 403", r2.status === 403, `got ${r2.status}`);
    }

    console.log("\nSign-up password policy");
    const uname = "trav" + Date.now().toString(36);
    const email = `${uname}@example.test`;
    const user = new Client();
    {
        const token = await user.csrf("/signup");
        let r = await user.post("/signup", { _csrf: token, username: uname, email, password: "1234", confirmPassword: "1234" }, { follow: true });
        check("Weak password '1234' rejected", r.text.includes("Use at least 10 characters"));
        r = await user.post("/signup", { _csrf: await user.csrf("/signup"), username: uname, email, password: "Password123!", confirmPassword: "Password123!" }, { follow: true });
        check("Common word dressed up (Password123!) rejected", r.text.includes("too common"));
        r = await user.post("/signup", { _csrf: await user.csrf("/signup"), username: uname, email, password: uname + "A1!xx", confirmPassword: uname + "A1!xx" }, { follow: true });
        check("Password containing username rejected", r.text.includes("Don&#39;t include your username"));
        r = await user.post("/signup", { _csrf: await user.csrf("/signup"), username: uname, email, password: STRONG, confirmPassword: STRONG + "x" });
        check("Mismatched confirmation rejected", r.location === "/signup");
        r = await user.post("/signup", { _csrf: await user.csrf("/signup"), username: uname, email, password: STRONG, confirmPassword: STRONG });
        check("Strong password accepted → redirected to /listings", r.location === "/listings", `location ${r.location}`);
        const dup = new Client();
        r = await dup.post("/signup", { _csrf: await dup.csrf("/signup"), username: uname.toUpperCase(), email: "x" + email, password: STRONG, confirmPassword: STRONG }, { follow: true });
        check("Case-insensitive duplicate username rejected", r.text.includes("That username is taken"));
        r = await dup.post("/signup", { _csrf: await dup.csrf("/signup"), username: uname + "2", email: email.toUpperCase(), password: STRONG, confirmPassword: STRONG }, { follow: true });
        check("Duplicate email rejected", r.text.includes("already exists"));
    }

    console.log("\nLogin hardening");
    {
        const c = new Client();
        let r = await c.post("/login", { _csrf: await c.csrf(), "username[$ne]": "x", "password[$ne]": "x" });
        check("NoSQL operator injection does not log in", r.location === "/login", `location ${r.location}`);
        r = await c.post("/login", { _csrf: await c.csrf(), username: "doesnotexist", password: "whatever" }, { follow: true });
        const unknownMsg = r.text.includes("Incorrect username or password");
        r = await c.post("/login", { _csrf: await c.csrf(), username: "testhost", password: "wrong-password" }, { follow: true });
        check("Same error for unknown user and wrong password (no enumeration)", unknownMsg && r.text.includes("Incorrect username or password"));

        // Legacy PBKDF2 account → migrates to bcrypt and is told to choose a stronger password
        const legacy = new Client();
        r = await legacy.post("/login", { _csrf: await legacy.csrf(), username: "legacy", password: "1234" });
        check("Legacy (passport-local-mongoose) password still works", r.location === "/profile#password", `location ${r.location}`);
        r = await legacy.get("/listings");
        check("Weak-password banner shown after login", r.text.includes("security rules. Update it"));
        const again = new Client();
        r = await again.post("/login", { _csrf: await again.csrf(), username: "legacy", password: "1234" });
        check("Migrated bcrypt hash verifies on next login", r.location === "/profile#password");

        // Account lockout
        const atk = new Client();
        for (let i = 0; i < 5; i++) await atk.post("/login", { _csrf: await atk.csrf(), username: uname, password: "Wrong#Pass" + i });
        r = await atk.post("/login", { _csrf: await atk.csrf(), username: uname, password: STRONG }, { follow: true });
        check("Account locked after 5 failures (even correct password refused)", r.text.includes("locked"));
    }

    console.log("\nForgot / reset password");
    if (!LOG) {
        console.log("  (skipped: pass the server log path to test reset links)");
    } else {
        const c = new Client();
        let r = await c.post("/forgot-password", { _csrf: await c.csrf("/forgot-password"), identifier: "nobody@example.test" });
        const unknownLoc = r.location;
        r = await c.post("/forgot-password", { _csrf: await c.csrf("/forgot-password"), identifier: email });
        check("Same response for unknown and known email", unknownLoc === r.location && r.location === "/forgot-password/sent");
        await new Promise((res) => setTimeout(res, 400));
        const link = lastResetLink(uname);
        check("Reset email generated with 64-hex token", !!link);
        r = await c.get("/reset-password/" + "a".repeat(64));
        check("Bogus token rejected", r.location === "/forgot-password");
        r = await c.get(link);
        check("Valid token opens reset form", r.status === 200 && r.text.includes("Choose a new password"));
        r = await c.post(link, { _csrf: await c.csrf(link), newPassword: "short", confirmPassword: "short" }, { follow: true });
        check("Reset enforces password policy", r.text.includes("Use at least 10 characters"));
        const NEW = "Monsoon!Trails2027";
        r = await c.post(link, { _csrf: await c.csrf(link), newPassword: NEW, confirmPassword: NEW });
        check("Reset succeeds and logs in", r.location === "/profile");
        r = await c.get(link);
        check("Reset token is single-use", r.location === "/forgot-password");
        r = await user.get("/profile");
        check("Old session signed out after reset", r.location === "/login", `got ${r.status} ${r.location}`);
        const fresh = new Client();
        r = await fresh.post("/login", { _csrf: await fresh.csrf(), username: uname, password: NEW });
        check("Reset also clears the lockout; new password logs in", r.location === "/listings", `location ${r.location}`);

        console.log("\nProfile: email & password");
        r = await fresh.get("/profile");
        check("Profile page renders", r.status === 200 && r.text.includes(uname));
        const tok = await fresh.csrf("/profile");
        r = await fresh.post("/profile/email?_method=PUT", { _csrf: tok, email: "new-" + email, currentPassword: "nope" }, { follow: true });
        check("Email change needs the current password", r.text.includes("current password is incorrect"));
        r = await fresh.post("/profile/email?_method=PUT", { _csrf: tok, email: "testhost@example.test", currentPassword: NEW }, { follow: true });
        check("Can't take another account's email", r.text.includes("Another account already uses"));
        r = await fresh.post("/profile/email?_method=PUT", { _csrf: tok, email: "new-" + email, currentPassword: NEW }, { follow: true });
        check("Email updated", r.text.includes("Email updated") && r.text.includes("new-" + email));

        const other = new Client();
        await other.post("/login", { _csrf: await other.csrf(), username: uname, password: NEW });
        const NEWER = "Highland@Route2028";
        r = await fresh.post("/profile/password?_method=PUT", { _csrf: tok, currentPassword: NEW, newPassword: NEWER, confirmPassword: NEWER });
        check("Password changed", r.location === "/profile#password");
        r = await fresh.get("/profile");
        check("Current session stays logged in", r.status === 200);
        r = await other.get("/profile");
        check("Other sessions are signed out", r.location === "/login");
    }

    console.log("\nXSS & authorization");
    {
        const c = new Client();
        await c.post("/login", { _csrf: await c.csrf(), username: "testhost", password: "Test#Host2026!" });
        const list = await c.get("/listings");
        const id = list.text.match(/href="\/listings\/([a-f0-9]{24})"/)[1];
        const payload = `<script>alert(1)</script><img src=x onerror=alert(2)>`;
        let r = await c.post(`/listings/${id}/reviews`, { _csrf: await c.csrf(`/listings/${id}`), "review[rating]": "4", "review[comment]": payload });
        r = await c.get(`/listings/${id}`);
        check("Review HTML is escaped", !r.text.includes(payload) && r.text.includes("&lt;script&gt;"));
        r = await c.post(`/listings/${id}/reviews`, { _csrf: await c.csrf(`/listings/${id}`), "review[rating]": "9", "review[comment]": "x" });
        check("Out-of-range rating rejected", r.status === 302 || r.status === 400);

        const stranger = new Client();
        const STR = "Stranger#Pass2026";
        const sname = "str" + Date.now().toString(36);
        await stranger.post("/signup", { _csrf: await stranger.csrf("/signup"), username: sname, email: sname + "@example.test", password: STR, confirmPassword: STR });
        r = await stranger.get(`/listings/${id}/edit`);
        check("Non-owner can't open edit form", r.location === `/listings/${id}`);
        r = await stranger.post(`/listings/${id}?_method=DELETE`, { _csrf: await stranger.csrf(`/listings/${id}`) });
        check("Non-owner can't delete listing", r.location === `/listings/${id}`);
        const still = await c.get(`/listings/${id}`);
        check("Listing still exists", still.status === 200);
        const reviewId = still.text.match(new RegExp(`/listings/${id}/reviews/([a-f0-9]{24})`))?.[1];
        r = await stranger.post(`/listings/${id}/reviews/${reviewId}?_method=DELETE`, { _csrf: await stranger.csrf(`/listings/${id}`) });
        check("Non-author can't delete a review", r.location === `/listings/${id}`);

        r = await stranger.post("/logout", { _csrf: await stranger.csrf("/listings") });
        check("Logout requires POST + CSRF and works", r.location === "/listings");
        r = await stranger.get("/logout");
        check("GET /logout no longer logs out (404)", r.status === 404);
    }

    console.log("\nOpen redirect");
    {
        const c = new Client();
        await c.get("//evil.example/");
        let r = await c.post("/login", { _csrf: await c.csrf(), username: "testhost", password: "Test#Host2026!" });
        check("Login never redirects off-site", r.location && r.location.startsWith("/") && !r.location.startsWith("//"), r.location);
    }

    console.log(`\n${passed} passed, ${failed} failed\n`);
    process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
