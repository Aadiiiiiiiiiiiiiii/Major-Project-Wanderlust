const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

// On Render every request arrives through Cloudflare, which sets CF-Connecting-IP to the
// real visitor IP (and overwrites any client-supplied value). Keying on it keeps one
// visitor from sharing a limit with everyone else on the same Cloudflare edge.
const useCfHeader = process.env.NODE_ENV === "production" && process.env.TRUST_CF_HEADER !== "0";
function clientKey(req) {
    const ip = (useCfHeader && req.get("cf-connecting-ip")) || req.ip || "unknown";
    return ipKeyGenerator(ip);
}

function flashLimiter({ windowMs, limit, message, redirect }) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        keyGenerator: clientKey,
        handler: (req, res) => {
            req.flash("error", message);
            res.status(429).redirect(typeof redirect === "function" ? redirect(req) : redirect);
        },
    });
}

module.exports = {
    // Whole-site safety net against floods from a single IP.
    global: rateLimit({
        windowMs: 60 * 1000,
        limit: Number(process.env.GLOBAL_RATE_LIMIT || 300),
        standardHeaders: "draft-8",
        legacyHeaders: false,
        keyGenerator: clientKey,
        skip: (req) => req.path.startsWith("/css/") || req.path.startsWith("/js/") || req.path.startsWith("/vendor/") || req.path.startsWith("/img/"),
        message: "Too many requests. Slow down and try again in a minute.",
    }),
    login: flashLimiter({
        windowMs: 15 * 60 * 1000,
        limit: Number(process.env.LOGIN_RATE_LIMIT || 10),
        message: "Too many login attempts from your network. Wait 15 minutes and try again.",
        redirect: "/login",
    }),
    signup: flashLimiter({
        windowMs: 60 * 60 * 1000,
        limit: 10,
        message: "Too many sign-ups from your network. Try again later.",
        redirect: "/signup",
    }),
    forgot: flashLimiter({
        windowMs: 60 * 60 * 1000,
        limit: Number(process.env.FORGOT_RATE_LIMIT || 5),
        message: "Too many reset requests. Wait an hour before asking for another link.",
        redirect: "/forgot-password",
    }),
    reset: flashLimiter({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        message: "Too many attempts. Wait a few minutes and try again.",
        redirect: "/forgot-password",
    }),
    account: flashLimiter({
        windowMs: 15 * 60 * 1000,
        limit: Number(process.env.ACCOUNT_RATE_LIMIT || 20),
        message: "Too many account changes. Wait a few minutes and try again.",
        redirect: "/profile",
    }),
    write: flashLimiter({
        windowMs: 15 * 60 * 1000,
        limit: 60,
        message: "You're posting too quickly. Wait a few minutes and try again.",
        redirect: "/listings",
    }),
};
