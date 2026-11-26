const crypto = require("crypto");
const bcrypt = require("bcryptjs");

// bcrypt work factor. 12 is the current OWASP-recommended minimum for bcrypt.
const BCRYPT_ROUNDS = 12;
// bcrypt only uses the first 72 bytes of input; anything longer would be silently ignored.
const MAX_PASSWORD_BYTES = 72;
const MIN_PASSWORD_LENGTH = 10;

// A short deny-list of the most common breached passwords (and patterns that pass the
// character-class rules but are still trivially guessed).
const COMMON_PASSWORDS = new Set([
    "password", "password1", "password123", "passw0rd", "p@ssw0rd", "p@ssword1",
    "123456", "1234567", "12345678", "123456789", "1234567890", "qwerty", "qwerty123",
    "qwertyuiop", "abc123", "111111", "123123", "iloveyou", "admin", "admin123",
    "welcome", "welcome1", "welcome@123", "letmein", "monkey", "dragon", "football",
    "baseball", "sunshine", "princess", "trustno1", "india@123", "india123",
    "wanderlust", "wanderlust1", "wanderlust@123", "summer2024", "winter2024",
    "summer2025", "winter2025", "summer2026", "winter2026", "changeme", "zaq12wsx",
    "1q2w3e4r", "1qaz2wsx", "asdfghjkl", "superman", "batman", "master", "shadow",
]);

const COMMON_WORDS = new Set([
    "password", "passw", "pass", "qwerty", "qwertyuiop", "asdf", "asdfgh", "asdfghjkl", "zxcvbn",
    "welcome", "admin", "administrator", "letmein", "iloveyou", "india", "wanderlust", "abc",
    "abcd", "abcdef", "login", "user", "test", "monkey", "dragon", "sunshine", "princess",
    "football", "cricket", "baseball", "master", "shadow", "superman", "batman", "hello",
    "secret", "changeme", "summer", "winter", "spring", "autumn", "january", "qazwsx",
]);

/**
 * Returns a list of human-readable problems with the password. An empty list means
 * the password satisfies the policy. The same rules are mirrored client-side in
 * public/js/app.js for the live strength checklist.
 */
function checkPasswordStrength(password, { username = "", email = "" } = {}) {
    const problems = [];
    if (typeof password !== "string" || password.length === 0) {
        return ["Enter a password."];
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
        problems.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
        problems.push("Use 72 characters or fewer.");
    }
    if (!/[a-z]/.test(password)) problems.push("Add a lowercase letter.");
    if (!/[A-Z]/.test(password)) problems.push("Add an uppercase letter.");
    if (!/[0-9]/.test(password)) problems.push("Add a number.");
    if (!/[^A-Za-z0-9]/.test(password)) problems.push("Add a symbol, such as ! @ # or $.");
    if (/(.)\1{3,}/.test(password)) problems.push("Avoid repeating the same character 4 or more times.");

    const lower = password.toLowerCase();
    // Also catch a common word dressed up with digits/symbols, e.g. "Password123!" or "Qwerty@2026".
    const core = lower.replace(/[^a-z]/g, "");
    if (COMMON_PASSWORDS.has(lower) || COMMON_WORDS.has(core)) {
        problems.push("This password is too common. Pick something less predictable.");
    }
    const uname = String(username || "").toLowerCase();
    if (uname.length >= 3 && lower.includes(uname)) {
        problems.push("Don't include your username in your password.");
    }
    const emailName = String(email || "").toLowerCase().split("@")[0];
    if (emailName && emailName.length >= 3 && lower.includes(emailName)) {
        problems.push("Don't include your email name in your password.");
    }
    return problems;
}

function hashPassword(password) {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
}

function verifyBcrypt(password, hash) {
    return bcrypt.compare(password, hash);
}

/**
 * Verify a password against a hash produced by passport-local-mongoose (the scheme the
 * app used before this upgrade): PBKDF2-SHA256, 25,000 iterations, 512-byte key, hex.
 * Used only to migrate existing accounts to bcrypt on their next successful login.
 */
function verifyLegacyPbkdf2(password, salt, hash) {
    return new Promise((resolve) => {
        if (!salt || !hash) return resolve(false);
        crypto.pbkdf2(password, salt, 25000, 512, "sha256", (err, derived) => {
            if (err) return resolve(false);
            const expected = Buffer.from(hash, "hex");
            if (expected.length !== derived.length) return resolve(false);
            resolve(crypto.timingSafeEqual(derived, expected));
        });
    });
}

// Pre-computed hash used to spend the same time on unknown usernames, so response
// timing doesn't reveal which usernames exist.
let dummyHashPromise;
function burnTime(password) {
    if (!dummyHashPromise) dummyHashPromise = hashPassword("timing-equaliser-Placeholder#1");
    return dummyHashPromise.then((h) => verifyBcrypt(String(password || ""), h)).then(() => false);
}

function generateToken() {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    return { token, tokenHash };
}

function hashToken(token) {
    return crypto.createHash("sha256").update(String(token)).digest("hex");
}

module.exports = {
    MIN_PASSWORD_LENGTH,
    checkPasswordStrength,
    hashPassword,
    verifyBcrypt,
    verifyLegacyPbkdf2,
    burnTime,
    generateToken,
    hashToken,
};
