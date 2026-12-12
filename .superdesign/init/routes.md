# Routes

Stack: Express 4 server-rendered **EJS** views (ejs-mate layouts), **Tailwind CSS v4** (@tailwindcss/cli, tokens in `src/styles/input.css` via `@theme`), **Lucide** icons (`<i data-lucide="name">` replaced client-side, stroke-width 1.75), vanilla JS in `public/js/app.js` (data-attribute hooks). No React/Vue. Font: IBM Plex Sans (Google Fonts). Currency INR (₹), 18% GST.

| URL | View | Notes |
|---|---|---|
| / | redirect → /listings | |
| /listings | views/listings/index.ejs | Explore: filters (q, minPrice, maxPrice, sort), category chips, card grid (24/page), pagination |
| /listings/new | views/listings/new.ejs (+ _form.ejs) | Create listing (auth) |
| /listings/:id | views/listings/show.ejs | Listing detail, rating breakdown, reviews, price card, owner panel |
| /listings/:id/edit | views/listings/edit.ejs (+ _form.ejs) | Edit listing (owner) |
| /profile | views/users/profile.ejs | Account settings: tabs Profile / Password & security / My listings (hash-driven) |
| /login, /signup | views/users/login.ejs, signup.ejs | Centered auth cards, no nav/footer |
| /forgot-password, /forgot-password/sent, /reset-password/:token | views/users/forgot*.ejs, reset.ejs | Password reset flow |
| /privacy, /terms | views/pages/legal.ejs | Legal prose |
| any error | views/error.ejs | 404/403/429/500 |

### `routes/listing.js`
Router config.

```js
const express = require("express");
const router = express.Router({ mergeParams: true });
const wrapAsync = require("../utils/wrapAsync.js");
const limits = require("../utils/rateLimits.js");
const { isLoggedIn, isOwner, validateListing, validateObjectIds } = require("../middleware.js");
const listingController = require("../controllers/listings.js");
const { upload } = require("../cloudConfig.js");

router
    .route("/")
    .get(wrapAsync(listingController.index))
    .post(isLoggedIn, limits.write, upload.single("listing[image]"), validateListing, wrapAsync(listingController.createListing));

router.get("/new", isLoggedIn, listingController.renderNewForm);

router
    .route("/:id")
    .all(validateObjectIds)
    .get(wrapAsync(listingController.showListing))
    .put(isLoggedIn, limits.write, wrapAsync(isOwner), upload.single("listing[image]"), validateListing, wrapAsync(listingController.updateListing))
    .delete(isLoggedIn, wrapAsync(isOwner), wrapAsync(listingController.destroyListing));

router.get("/:id/edit", validateObjectIds, isLoggedIn, wrapAsync(isOwner), wrapAsync(listingController.renderEditForm));

module.exports = router;
```

### `routes/review.js`
Router config.

```js
const express = require("express");
const router = express.Router({ mergeParams: true });
const wrapAsync = require("../utils/wrapAsync.js");
const limits = require("../utils/rateLimits.js");
const { validateReview, isLoggedIn, isReviewAuthor, validateObjectIds } = require("../middleware.js");
const reviewController = require("../controllers/reviews.js");

router.post("/", validateObjectIds, isLoggedIn, limits.write, validateReview, wrapAsync(reviewController.createReview));

router.delete("/:reviewId", validateObjectIds, isLoggedIn, wrapAsync(isReviewAuthor), wrapAsync(reviewController.destroyReview));

module.exports = router;
```

### `routes/user.js`
Router config.

```js
const express = require("express");
const router = express.Router();
const passport = require("passport");
const wrapAsync = require("../utils/wrapAsync");
const limits = require("../utils/rateLimits.js");
const csrfProtection = require("../utils/csrf.js");
const { upload } = require("../cloudConfig.js");
const { saveRedirectUrl, isLoggedIn, isLoggedOut } = require("../middleware.js");
const userController = require("../controllers/users.js");

router
    .route("/signup")
    .get(isLoggedOut, userController.renderSignupForm)
    .post(isLoggedOut, limits.signup, wrapAsync(userController.signup));

router
    .route("/login")
    .get(isLoggedOut, userController.renderLoginForm)
    .post(
        isLoggedOut,
        limits.login,
        saveRedirectUrl,
        passport.authenticate("local", { failureRedirect: "/login", failureFlash: true }),
        userController.login
    );

router.post("/logout", userController.logout);

router
    .route("/forgot-password")
    .get(userController.renderForgotForm)
    .post(limits.forgot, wrapAsync(userController.forgotPassword));
router.get("/forgot-password/sent", userController.renderForgotSent);

router
    .route("/reset-password/:token")
    .get(wrapAsync(userController.renderResetForm))
    .post(limits.reset, wrapAsync(userController.resetPassword));

router.get("/profile", isLoggedIn, wrapAsync(userController.renderProfile));
router
    .route("/profile/avatar")
    // Multipart: CSRF token travels in the query string and is checked by the app-level
    // middleware before multer reads the file.
    .post(isLoggedIn, limits.account, upload.single("avatar"), wrapAsync(userController.updateAvatar))
    .delete(isLoggedIn, limits.account, wrapAsync(userController.removeAvatar));
router.put("/profile/email", isLoggedIn, limits.account, wrapAsync(userController.updateEmail));
router.put("/profile/password", isLoggedIn, limits.account, wrapAsync(userController.updatePassword));

module.exports = router;
```
