const Joi = require("joi");

const CATEGORIES = [
    "trending", "rooms", "iconic-cities", "mountains", "castles", "pools",
    "camping", "farms", "arctic", "domes", "boats",
];

const text = (max) => Joi.string().trim().max(max);

module.exports.CATEGORIES = CATEGORIES;

module.exports.listingSchema = Joi.object({
    listing: Joi.object({
        title: text(100).required(),
        description: text(2000).required(),
        location: text(100).required(),
        price: Joi.number().min(0).max(10000000).required(),
        country: text(60).required(),
        category: Joi.string().valid(...CATEGORIES, "").optional(),
    }).required(),
    _csrf: Joi.string().optional(),
});

module.exports.reviewSchema = Joi.object({
    review: Joi.object({
        rating: Joi.number().integer().min(1).max(5).required(),
        comment: text(1000).required(),
    }).required(),
    _csrf: Joi.string().optional(),
});

const username = Joi.string()
    .trim()
    .min(3)
    .max(30)
    .pattern(/^[a-zA-Z0-9_.-]+$/)
    .messages({
        "string.pattern.base": "Usernames can use letters, numbers, dots, dashes and underscores.",
        "string.min": "Usernames need at least 3 characters.",
        "string.max": "Usernames can be at most 30 characters.",
        "string.empty": "Enter a username.",
    });

const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(254).messages({
    "string.email": "Enter a valid email address.",
    "string.empty": "Enter your email address.",
});

module.exports.signupSchema = Joi.object({
    username: username.required(),
    email: email.required(),
    password: Joi.string().max(200).required(),
    confirmPassword: Joi.string().max(200).allow(""),
    _csrf: Joi.string().optional(),
});

module.exports.emailUpdateSchema = Joi.object({
    email: email.required(),
    currentPassword: Joi.string().max(200).required().messages({ "string.empty": "Enter your current password." }),
    _csrf: Joi.string().optional(),
});

module.exports.passwordUpdateSchema = Joi.object({
    currentPassword: Joi.string().max(200).required().messages({ "string.empty": "Enter your current password." }),
    newPassword: Joi.string().max(200).required(),
    confirmPassword: Joi.string().max(200).required(),
    _csrf: Joi.string().optional(),
});

module.exports.forgotSchema = Joi.object({
    identifier: Joi.string().trim().max(254).required().messages({ "string.empty": "Enter your email or username." }),
    _csrf: Joi.string().optional(),
});

module.exports.resetSchema = Joi.object({
    newPassword: Joi.string().max(200).required(),
    confirmPassword: Joi.string().max(200).required(),
    _csrf: Joi.string().optional(),
});
