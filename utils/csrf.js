const crypto = require("crypto");
const ExpressError = require("./ExpressError.js");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const FORM_PAGES = /^\/(login|signup|forgot-password|reset-password)(\/|$)/;

/**
 * Synchronizer-token CSRF protection. A random token lives in the session and must be
 * echoed back on every state-changing request, via a hidden `_csrf` field, an
 * `x-csrf-token` header, or (for multipart forms whose body is parsed later) the query string.
 */
function csrfProtection(req, res, next) {
    if (!req.session) return next(new Error("csrfProtection requires sessions"));

    if (SAFE_METHODS.has(req.method)) {
        // Only mint a token (and therefore a session cookie) when the page can contain a
        // state-changing form: signed-in users, or the logged-out auth pages. Anonymous
        // browsing stays cookie-free, which also keeps the session store small under load.
        const needsToken =
            req.session.csrfToken ||
            (req.isAuthenticated && req.isAuthenticated()) ||
            FORM_PAGES.test(req.path);
        if (needsToken && !req.session.csrfToken) {
            req.session.csrfToken = crypto.randomBytes(32).toString("hex");
        }
        res.locals.csrfToken = req.session.csrfToken || "";
        return next();
    }
    res.locals.csrfToken = req.session.csrfToken || "";
    if (!req.session.csrfToken) {
        return next(new ExpressError(403, "Your session expired or the form was out of date. Refresh the page and try again."));
    }

    const sent =
        (req.body && typeof req.body._csrf === "string" && req.body._csrf) ||
        req.get("x-csrf-token") ||
        (typeof req.query._csrf === "string" && req.query._csrf) ||
        "";
    const expected = Buffer.from(req.session.csrfToken);
    const actual = Buffer.from(String(sent));
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
        return next(new ExpressError(403, "Your session expired or the form was out of date. Refresh the page and try again."));
    }
    next();
}

module.exports = csrfProtection;
