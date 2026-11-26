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
