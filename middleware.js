const mongoose = require("mongoose");
const Listing = require("./models/listing");
const Review = require("./models/reviews");
const ExpressError = require("./utils/ExpressError.js");
const { listingSchema, reviewSchema } = require("./schema.js");

module.exports.isLoggedIn = (req, res, next) => {
    if (!req.isAuthenticated()) {
        // Only remember GET pages; redirecting back to a POST/DELETE URL would 404.
        if (req.method === "GET") req.session.redirectUrl = req.originalUrl;
        req.flash("error", "Log in to continue.");
        return res.redirect("/login");
    }
    next();
};

module.exports.isLoggedOut = (req, res, next) => {
    if (req.isAuthenticated()) return res.redirect("/listings");
    next();
};

module.exports.saveRedirectUrl = (req, res, next) => {
    const url = req.session.redirectUrl;
    // Accept only same-site relative paths (no //evil.com or /\evil.com).
    if (typeof url === "string" && url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) {
        res.locals.redirectUrl = url;
    }
    next();
};

module.exports.validateObjectIds = (req, res, next) => {
    for (const key of ["id", "reviewId"]) {
        if (req.params[key] !== undefined && !mongoose.isValidObjectId(req.params[key])) {
            return next(new ExpressError(404, "We couldn't find that page."));
        }
    }
    next();
};

module.exports.isOwner = async (req, res, next) => {
    const { id } = req.params;
    const listing = await Listing.findById(id);
    if (!listing) {
        req.flash("error", "That listing doesn't exist anymore.");
        return res.redirect("/listings");
    }
    if (!listing.owner || !listing.owner.equals(req.user._id)) {
        req.flash("error", "Only the host of this listing can change it.");
        return res.redirect(`/listings/${id}`);
    }
    res.locals.listing = listing;
    next();
};

function joiMessage(error) {
    return error.details.map((el) => el.message.replace(/"/g, "")).join(", ");
}

module.exports.validateListing = (req, res, next) => {
    const { error, value } = listingSchema.validate(req.body, { stripUnknown: true });
    if (error) throw new ExpressError(400, joiMessage(error));
    req.body = value;
    next();
};

module.exports.validateReview = (req, res, next) => {
    const { error, value } = reviewSchema.validate(req.body, { stripUnknown: true });
    if (error) throw new ExpressError(400, joiMessage(error));
    req.body = value;
    next();
};

module.exports.isReviewAuthor = async (req, res, next) => {
    const { id, reviewId } = req.params;
    const review = await Review.findById(reviewId);
    if (!review) {
        req.flash("error", "That review doesn't exist anymore.");
        return res.redirect(`/listings/${id}`);
    }
    if (!review.author || !review.author.equals(req.user._id)) {
        req.flash("error", "You can only delete reviews you wrote.");
        return res.redirect(`/listings/${id}`);
    }
    next();
};

module.exports.joiMessage = joiMessage;
