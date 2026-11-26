const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const {
    hashPassword,
    verifyBcrypt,
    verifyLegacyPbkdf2,
    checkPasswordStrength,
} = require("../utils/password.js");

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const userSchema = new Schema(
    {
        username: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            minlength: 3,
            maxlength: 30,
        },
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            maxlength: 254,
        },
        // bcrypt hash (current scheme)
        passwordHash: { type: String, select: false },
        // passport-local-mongoose PBKDF2 fields (legacy; removed after the user's next login)
        hash: { type: String, select: false },
        salt: { type: String, select: false },

        avatar: {
            url: String,
            filename: String,
        },

        // Password reset (only a SHA-256 of the emailed token is stored)
        resetPasswordToken: { type: String, select: false, index: true },
        resetPasswordExpires: { type: Date, select: false },

        // Brute-force protection
        failedLoginAttempts: { type: Number, default: 0, select: false },
        lockUntil: { type: Date, select: false },

        // Bumped whenever the password changes; sessions carrying an older value are rejected.
        tokenVersion: { type: Number, default: 0 },
        passwordChangedAt: Date,
        weakPassword: { type: Boolean, default: false },
    },
    { timestamps: true }
);

userSchema.virtual("isLocked").get(function () {
    return Boolean(this.lockUntil && this.lockUntil > Date.now());
});

userSchema.virtual("initials").get(function () {
    return (this.username || "?").slice(0, 2).toUpperCase();
});

userSchema.methods.setPassword = async function (password) {
    this.passwordHash = await hashPassword(password);
    this.hash = undefined;
    this.salt = undefined;
    this.passwordChangedAt = new Date();
    this.tokenVersion = (this.tokenVersion || 0) + 1;
    this.weakPassword = false;
};

/**
 * Checks the password against the stored hash. Accounts created before the bcrypt
 * upgrade are verified with the legacy PBKDF2 scheme and transparently re-hashed.
 * Requires the document to be loaded with +passwordHash +hash +salt.
 */
userSchema.methods.verifyPassword = async function (password) {
    if (typeof password !== "string") return false;
    if (this.passwordHash) {
        return verifyBcrypt(password, this.passwordHash);
    }
    const ok = await verifyLegacyPbkdf2(password, this.salt, this.hash);
    if (ok) {
        // Migrate to bcrypt without bumping tokenVersion (that would log the user out).
        this.passwordHash = await hashPassword(password);
        this.hash = undefined;
        this.salt = undefined;
        this.weakPassword =
            checkPasswordStrength(password, { username: this.username, email: this.email }).length > 0;
    }
    return ok;
};

userSchema.methods.registerFailedLogin = async function () {
    // If a previous lock has expired, start counting again.
    if (this.lockUntil && this.lockUntil < Date.now()) {
        this.failedLoginAttempts = 0;
        this.lockUntil = undefined;
    }
    this.failedLoginAttempts = (this.failedLoginAttempts || 0) + 1;
    if (this.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        this.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    }
    await this.save();
};

userSchema.methods.clearFailedLogins = function () {
    this.failedLoginAttempts = 0;
    this.lockUntil = undefined;
};

userSchema.statics.findForLogin = function (username) {
    if (typeof username !== "string") return null;
    return this.findOne({ username: username.trim() }).select(
        "+passwordHash +hash +salt +failedLoginAttempts +lockUntil"
    );
};

userSchema.statics.LOCK_MINUTES = LOCK_MINUTES;

module.exports = mongoose.model("User", userSchema);
