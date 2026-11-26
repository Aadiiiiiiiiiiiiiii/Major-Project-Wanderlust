const express = require("express");
const router = express.Router({ mergeParams: true });
const wrapAsync = require("../utils/wrapAsync.js");
const limits = require("../utils/rateLimits.js");
const { validateReview, isLoggedIn, isReviewAuthor, validateObjectIds } = require("../middleware.js");
const reviewController = require("../controllers/reviews.js");

router.post("/", validateObjectIds, isLoggedIn, limits.write, validateReview, wrapAsync(reviewController.createReview));

router.delete("/:reviewId", validateObjectIds, isLoggedIn, wrapAsync(isReviewAuthor), wrapAsync(reviewController.destroyReview));

module.exports = router;
