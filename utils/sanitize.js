// Removes keys that MongoDB would treat as operators ($gt, $ne, ...) or paths (a.b)
// from user-controlled objects, preventing NoSQL operator injection.
function clean(obj, depth = 0) {
    if (!obj || typeof obj !== "object" || depth > 10) return;
    for (const key of Object.keys(obj)) {
        if (key.startsWith("$") || key.includes(".")) {
            delete obj[key];
        } else {
            clean(obj[key], depth + 1);
        }
    }
}

module.exports = function sanitize(req, res, next) {
    clean(req.body);
    clean(req.query);
    clean(req.params);
    next();
};
