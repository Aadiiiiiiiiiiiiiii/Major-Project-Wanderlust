const passport = require("passport");
const LocalStrategy = require("passport-local");
const mongoose = require("mongoose");
const User = require("../models/user.js");
const { burnTime } = require("../utils/password.js");

const GENERIC_FAILURE = "Incorrect username or password.";

passport.use(
    new LocalStrategy(async (username, password, done) => {
        try {
            if (typeof username !== "string" || typeof password !== "string") {
                return done(null, false, { message: GENERIC_FAILURE });
            }
            const user = await User.findForLogin(username);
            if (!user) {
                await burnTime(password);
                return done(null, false, { message: GENERIC_FAILURE });
            }
            if (user.isLocked) {
                const minutes = Math.ceil((user.lockUntil - Date.now()) / 60000);
                return done(null, false, {
                    message: `Too many failed attempts. This account is locked for ${minutes} more minute${minutes === 1 ? "" : "s"}. You can reset your password to unlock it now.`,
                });
            }
            const ok = await user.verifyPassword(password);
            if (!ok) {
                await user.registerFailedLogin();
                if (user.isLocked) {
                    return done(null, false, {
                        message: `Too many failed attempts. This account is locked for ${User.LOCK_MINUTES} minutes. You can reset your password to unlock it now.`,
                    });
                }
                return done(null, false, { message: GENERIC_FAILURE });
            }
            user.clearFailedLogins();
            await user.save();
            return done(null, user);
        } catch (err) {
            return done(err);
        }
    })
);

// The session stores the user id plus the token version. Changing or resetting the
// password bumps the version, which signs out every other session.
passport.serializeUser((user, done) => {
    done(null, { id: String(user._id), v: user.tokenVersion || 0 });
});

passport.deserializeUser(async (data, done) => {
    try {
        // Sessions created by the old passport-local-mongoose setup stored a bare username.
        if (!data || typeof data !== "object" || !mongoose.isValidObjectId(data.id)) {
            return done(null, false);
        }
        const user = await User.findById(data.id);
        if (!user || (user.tokenVersion || 0) !== data.v) return done(null, false);
        return done(null, user);
    } catch (err) {
        return done(err);
    }
});

module.exports = passport;
