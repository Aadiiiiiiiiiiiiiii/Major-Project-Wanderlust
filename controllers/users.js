const User = require("../models/user");
const Listing = require("../models/listing");
const Review = require("../models/reviews");
const ExpressError = require("../utils/ExpressError.js");
const { joiMessage } = require("../middleware.js");
const { uploadBuffer, destroyImage } = require("../cloudConfig.js");
const { checkPasswordStrength, generateToken, hashToken } = require("../utils/password.js");
const mailer = require("../utils/mailer.js");
const {
    signupSchema,
    emailUpdateSchema,
    passwordUpdateSchema,
    forgotSchema,
    resetSchema,
} = require("../schema.js");

const RESET_MINUTES = 30;

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function exactInsensitive(value) {
    return new RegExp(`^${escapeRegex(value)}$`, "i");
}

function appUrl() {
    // Reset links are built from configuration, never from the request's Host header,
    // so an attacker can't make us email a link to their own domain.
    const fallback = process.env.NODE_ENV === "production"
        ? "https://major-project-wanderlust-sbyb.onrender.com"
        : `http://localhost:${process.env.PORT || 8080}`;
    return (process.env.APP_URL || fallback).replace(/\/+$/, "");
}

function loginAsync(req, user) {
    return new Promise((resolve, reject) => req.login(user, (err) => (err ? reject(err) : resolve())));
}

function backWithError(req, res, path, message, form) {
    req.flash("error", message);
    if (form) req.session.formData = form;
    return res.redirect(path);
}

function notify(promise) {
    // Security notices are best-effort; a mail outage shouldn't fail the request.
    promise.catch(() => { /* already logged by the mailer */ });
}

/* ---------------- Sign up / log in / log out ---------------- */

module.exports.renderSignupForm = (req, res) => {
    const form = req.session.formData || {};
    delete req.session.formData;
    res.render("users/signup.ejs", { title: "Create your account", form });
};

module.exports.signup = async (req, res) => {
    const { error, value } = signupSchema.validate(req.body, { stripUnknown: true });
    const form = { username: req.body.username, email: req.body.email };
    if (error) return backWithError(req, res, "/signup", joiMessage(error), form);

    const { username, email, password, confirmPassword } = value;
    const problems = checkPasswordStrength(password, { username, email });
    if (problems.length) return backWithError(req, res, "/signup", problems.join(" "), form);
    if (confirmPassword !== undefined && confirmPassword !== "" && confirmPassword !== password) {
        return backWithError(req, res, "/signup", "The two passwords don't match.", form);
    }

    if (await User.exists({ username: exactInsensitive(username) })) {
        return backWithError(req, res, "/signup", "That username is taken. Try another one.", form);
    }
    if (await User.exists({ email: exactInsensitive(email) })) {
        return backWithError(req, res, "/signup", "An account with this email already exists. Log in, or reset your password if you've forgotten it.", form);
    }

    const user = new User({ username, email });
    await user.setPassword(password);
    await user.save();
    await loginAsync(req, user);
    req.flash("success", `Welcome to Wanderlust, ${user.username}.`);
    res.redirect("/listings");
};

module.exports.renderLoginForm = (req, res) => {
    res.render("users/login.ejs", { title: "Log in" });
};

module.exports.login = (req, res) => {
    if (req.user.weakPassword) {
        req.flash("error", "Your password doesn't meet our new security rules. Please choose a stronger one below.");
        return res.redirect("/profile#security");
    }
    req.flash("success", `Welcome back, ${req.user.username}.`);
    res.redirect(res.locals.redirectUrl || "/listings");
};

module.exports.logout = (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        req.flash("success", "You're logged out.");
        res.redirect("/listings");
    });
};

/* ---------------- Forgot / reset password ---------------- */

module.exports.renderForgotForm = (req, res) => {
    res.render("users/forgot.ejs", { title: "Reset your password" });
};

module.exports.forgotPassword = async (req, res) => {
    const { error, value } = forgotSchema.validate(req.body, { stripUnknown: true });
    if (error) return backWithError(req, res, "/forgot-password", joiMessage(error));

    const identifier = value.identifier;
    const query = identifier.includes("@")
        ? { email: exactInsensitive(identifier) }
        : { username: identifier };
    const users = await User.find(query).limit(5);

    if (users.length) {
        const accounts = [];
        for (const user of users) {
            const { token, tokenHash } = generateToken();
            user.resetPasswordToken = tokenHash;
            user.resetPasswordExpires = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
            await user.save();
            accounts.push({ username: user.username, url: `${appUrl()}/reset-password/${token}`, email: user.email });
        }
        // Group by address (usually just one) and send without awaiting, so the response
        // time is the same whether or not an account exists.
        const byEmail = accounts.reduce((acc, a) => ((acc[a.email] = acc[a.email] || []).push(a), acc), {});
        for (const [to, list] of Object.entries(byEmail)) {
            notify(mailer.sendPasswordReset({ to, accounts: list, minutes: RESET_MINUTES }));
        }
    }

    req.session.resetRequestedFor = identifier.includes("@") ? identifier : null;
    res.redirect("/forgot-password/sent");
};

module.exports.renderForgotSent = (req, res) => {
    const email = req.session.resetRequestedFor || null;
    res.render("users/forgot-sent.ejs", { title: "Check your email", email, minutes: RESET_MINUTES });
};

async function findByResetToken(token) {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
    return User.findOne({
        resetPasswordToken: hashToken(token),
        resetPasswordExpires: { $gt: new Date() },
    }).select("+resetPasswordToken +resetPasswordExpires +failedLoginAttempts +lockUntil");
}

module.exports.renderResetForm = async (req, res) => {
    const user = await findByResetToken(req.params.token);
    if (!user) {
        req.flash("error", "That reset link is invalid or has expired. Request a new one below.");
        return res.redirect("/forgot-password");
    }
    res.render("users/reset.ejs", { title: "Choose a new password", token: req.params.token, resetUser: user });
};

module.exports.resetPassword = async (req, res) => {
    const { token } = req.params;
    const user = await findByResetToken(token);
    if (!user) {
        req.flash("error", "That reset link is invalid or has expired. Request a new one below.");
        return res.redirect("/forgot-password");
    }
    const back = `/reset-password/${token}`;
    const { error, value } = resetSchema.validate(req.body, { stripUnknown: true });
    if (error) return backWithError(req, res, back, joiMessage(error));
    if (value.newPassword !== value.confirmPassword) return backWithError(req, res, back, "The two passwords don't match.");
    const problems = checkPasswordStrength(value.newPassword, { username: user.username, email: user.email });
    if (problems.length) return backWithError(req, res, back, problems.join(" "));

    await user.setPassword(value.newPassword);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.clearFailedLogins();
    await user.save();
    notify(mailer.sendSecurityNotice({ to: user.email, username: user.username, change: "password" }));

    await loginAsync(req, user);
    req.flash("success", "Password updated. You're logged in, and every other session has been signed out.");
    res.redirect("/profile");
};

/* ---------------- Profile ---------------- */

module.exports.renderProfile = async (req, res) => {
    const [listings, reviewCount] = await Promise.all([
        Listing.find({ owner: req.user._id }).select("title price location country image").sort({ _id: -1 }).lean(),
        Review.countDocuments({ author: req.user._id }),
    ]);
    res.render("users/profile.ejs", { title: "Account settings", listings, reviewCount, mailConfigured: mailer.isConfigured() });
};

module.exports.updateAvatar = async (req, res) => {
    if (!req.file) throw new ExpressError(400, "Choose an image to upload.");
    const user = req.user;
    const old = { url: user.avatar?.url, filename: user.avatar?.filename };
    user.avatar = await uploadBuffer(req.file, {
        folder: "avatars",
        transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face" }],
    });
    await user.save();
    await destroyImage(old);
    req.flash("success", "Profile photo updated.");
    res.redirect("/profile");
};

module.exports.removeAvatar = async (req, res) => {
    const user = req.user;
    const old = { url: user.avatar?.url, filename: user.avatar?.filename };
    user.avatar = undefined;
    await user.save();
    await destroyImage(old);
    req.flash("success", "Profile photo removed.");
    res.redirect("/profile");
};

async function loadWithSecrets(id) {
    return User.findById(id).select("+passwordHash +hash +salt +failedLoginAttempts +lockUntil");
}

async function checkCurrentPassword(user, password) {
    if (user.isLocked) {
        return "Too many incorrect attempts. Try again later, or log out and reset your password.";
    }
    const ok = await user.verifyPassword(password);
    if (!ok) {
        await user.registerFailedLogin();
        return "Your current password is incorrect.";
    }
    user.clearFailedLogins();
    return null;
}

module.exports.updateEmail = async (req, res) => {
    const { error, value } = emailUpdateSchema.validate(req.body, { stripUnknown: true });
    if (error) return backWithError(req, res, "/profile#email", joiMessage(error));

    const user = await loadWithSecrets(req.user._id);
    const problem = await checkCurrentPassword(user, value.currentPassword);
    if (problem) return backWithError(req, res, "/profile#email", problem);

    if (value.email === (user.email || "").toLowerCase()) {
        await user.save();
        return backWithError(req, res, "/profile#email", "That's already your email address.");
    }
    if (await User.exists({ email: exactInsensitive(value.email), _id: { $ne: user._id } })) {
        await user.save();
        return backWithError(req, res, "/profile#email", "Another account already uses that email.");
    }

    const oldEmail = user.email;
    user.email = value.email;
    await user.save();
    notify(mailer.sendSecurityNotice({ to: oldEmail, username: user.username, change: "email address" }));
    req.flash("success", "Email updated.");
    res.redirect("/profile#email");
};

module.exports.updatePassword = async (req, res) => {
    const { error, value } = passwordUpdateSchema.validate(req.body, { stripUnknown: true });
    if (error) return backWithError(req, res, "/profile#security", joiMessage(error));

    const user = await loadWithSecrets(req.user._id);
    const problem = await checkCurrentPassword(user, value.currentPassword);
    if (problem) return backWithError(req, res, "/profile#security", problem);

    if (value.newPassword !== value.confirmPassword) {
        await user.save();
        return backWithError(req, res, "/profile#security", "The two new passwords don't match.");
    }
    if (value.newPassword === value.currentPassword) {
        await user.save();
        return backWithError(req, res, "/profile#security", "Your new password must be different from the current one.");
    }
    const problems = checkPasswordStrength(value.newPassword, { username: user.username, email: user.email });
    if (problems.length) {
        await user.save();
        return backWithError(req, res, "/profile#security", problems.join(" "));
    }

    await user.setPassword(value.newPassword);
    await user.save();
    await loginAsync(req, user); // refresh this session with the new token version
    notify(mailer.sendSecurityNotice({ to: user.email, username: user.username, change: "password" }));
    req.flash("success", "Password updated. Other devices have been signed out.");
    res.redirect("/profile#security");
};
