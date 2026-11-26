if (process.env.NODE_ENV != "production") {
    require("dotenv").config({ quiet: true });
}

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const flash = require("connect-flash");
const helmet = require("helmet");
const compression = require("compression");
const passport = require("./config/passport.js");
const ExpressError = require("./utils/ExpressError.js");
const csrfProtection = require("./utils/csrf.js");
const limits = require("./utils/rateLimits.js");
const sanitize = require("./utils/sanitize.js");
const { MAX_FILE_BYTES } = require("./cloudConfig.js");

const listingsRouter = require("./routes/listing.js");
const reviewsRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");

const isProd = process.env.NODE_ENV === "production";
const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/wanderlust";
const dbUrl = isProd ? process.env.ATLASDB_URL : MONGO_URL;

if (!dbUrl) throw new Error("Database URL is missing");
if (!process.env.SECRET || process.env.SECRET.length < 16) {
    if (isProd) throw new Error("SECRET must be set to a long random string in production");
    console.warn("[warn] SECRET is missing or short; set a long random value in .env");
}

mongoose
    .connect(dbUrl, { maxPoolSize: Number(process.env.DB_POOL_SIZE || 20) })
    .then(() => console.log("Connected to DB"))
    .catch((err) => console.error("DB connection error", err));

const app = express();

app.disable("x-powered-by");
// Render (and Cloudflare in front of it) terminate TLS; trust the first proxy hop so
// secure cookies and per-IP rate limiting see the real client.
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? (isProd ? 1 : 0)));

app.engine("ejs", ejsMate);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
// Express caches compiled templates automatically in production; allow it for local benchmarks too.
if (process.env.VIEW_CACHE === "1") app.enable("view cache");

/* ---------------- Security headers ---------------- */
app.use(
    helmet({
        contentSecurityPolicy: {
            useDefaults: true,
            directives: {
                "default-src": ["'self'"],
                "script-src": ["'self'"],
                "style-src": ["'self'", "https://fonts.googleapis.com"],
                "font-src": ["'self'", "https://fonts.gstatic.com"],
                "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com", "https://images.unsplash.com", "https://plus.unsplash.com"],
                "connect-src": ["'self'"],
                "form-action": ["'self'"],
                "frame-ancestors": ["'none'"],
                "object-src": ["'none'"],
                "upgrade-insecure-requests": isProd ? [] : null,
            },
        },
        crossOriginEmbedderPolicy: false,
        referrerPolicy: { policy: "strict-origin-when-cross-origin" },
        hsts: isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
);
app.use((req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    next();
});

app.use(compression());

/* ---------------- Static assets ---------------- */
const staticOpts = { maxAge: isProd ? "7d" : 0, etag: true };
app.use(express.static(path.join(__dirname, "public"), staticOpts));
app.use("/vendor/lucide", express.static(path.join(__dirname, "node_modules/lucide/dist/umd"), staticOpts));

/* ---------------- Body parsing ---------------- */
app.use(express.urlencoded({ extended: true, limit: "50kb", parameterLimit: 50 }));
app.use(sanitize);
app.use(methodOverride("_method"));
app.use(limits.global);

/* ---------------- Sessions & auth ---------------- */
const store = MongoStore.create({
    mongoUrl: dbUrl,
    crypto: { secret: process.env.SECRET },
    touchAfter: 24 * 3600,
});
store.on("error", (err) => console.error("ERROR in Mongo Session Store", err));

app.use(
    session({
        store,
        name: "wl.sid",
        secret: process.env.SECRET || "dev-only-insecure-secret",
        resave: false,
        saveUninitialized: false,
        rolling: true,
        cookie: {
            maxAge: 7 * 24 * 60 * 60 * 1000,
            httpOnly: true,
            sameSite: "lax",
            secure: isProd,
        },
    })
);
app.use(flash());
app.use(passport.initialize());
app.use(passport.session());
app.use(csrfProtection);

app.use((req, res, next) => {
    // Reading flash creates `session.flash`, which would persist a session for every
    // anonymous visitor; only read it when there's something to show.
    const hasFlash = req.session.flash && Object.keys(req.session.flash).length > 0;
    res.locals.success = hasFlash ? req.flash("success") : [];
    res.locals.error = hasFlash ? req.flash("error") : [];
    res.locals.currUser = req.user || null;
    res.locals.currentPath = req.path;
    res.locals.query = req.query;
    res.locals.title = "";
    next();
});

/* ---------------- Routes ---------------- */
app.get("/", (req, res) => res.redirect("/listings"));
app.get("/healthz", (req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));

app.use("/listings", listingsRouter);
app.use("/listings/:id/reviews", reviewsRouter);
app.use("/", userRouter);

app.get(["/privacy", "/terms"], (req, res) => {
    res.render("pages/legal.ejs", { title: req.path === "/privacy" ? "Privacy" : "Terms", page: req.path.slice(1) });
});

app.all("*", (req, res, next) => {
    next(new ExpressError(404, "We couldn't find that page."));
});

/* ---------------- Errors ---------------- */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err && err.code === "LIMIT_FILE_SIZE") {
        err = new ExpressError(413, `That image is too large. Upload one under ${MAX_FILE_BYTES / 1024 / 1024} MB.`);
    } else if (err && err.name === "MulterError") {
        err = new ExpressError(400, "That upload couldn't be processed. Upload a single PNG, JPG or WebP image.");
    }
    const statusCode = err.statusCode || 500;
    // Never leak internal error details (stack traces, DB messages) to the browser.
    const message = statusCode >= 500 && !(err instanceof ExpressError)
        ? "Something went wrong on our side. Try again in a moment."
        : err.message;
    if (statusCode >= 500) console.error(err);

    // Errors can be raised before the locals middleware runs (e.g. CSRF), so fill gaps.
    res.locals.currUser = res.locals.currUser ?? req.user ?? null;
    res.locals.success = res.locals.success ?? [];
    res.locals.error = res.locals.error ?? [];
    res.locals.currentPath = req.path;
    res.locals.query = req.query || {};
    res.locals.csrfToken = res.locals.csrfToken ?? (req.session && req.session.csrfToken) ?? "";

    // For form submissions, send the person back to the form with the message.
    const referer = req.get("referer");
    if (req.method !== "GET" && statusCode < 500 && statusCode !== 403 && referer && req.session) {
        try {
            const url = new URL(referer);
            if (url.host === req.get("host")) {
                req.flash("error", message);
                return res.redirect(url.pathname + url.search + url.hash);
            }
        } catch (_) { /* fall through to error page */ }
    }
    res.status(statusCode).render("error.ejs", { message, statusCode, title: statusCode === 404 ? "Page not found" : "Something went wrong" });
});

const PORT = Number(process.env.PORT || 8080);
if (require.main === module || process.env.START_SERVER === "1") {
    app.listen(PORT, () => {
        console.log(`server is running on port ${PORT}`);
        console.log(`[mailer] transport: ${require("./utils/mailer.js").describeTransport()}`);
    });
}

module.exports = app;
