const Listing = require("../models/listing");
const ExpressError = require("../utils/ExpressError.js");
const { uploadBuffer, destroyImage } = require("../cloudConfig.js");
const { CATEGORIES } = require("../schema.js");

const PAGE_SIZE = 24;

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SORTS = {
    newest: { label: "Newest", spec: { _id: -1 } },
    price_asc: { label: "Price: low to high", spec: { price: 1, _id: -1 } },
    price_desc: { label: "Price: high to low", spec: { price: -1, _id: -1 } },
    rating: { label: "Top rated", spec: { avgRating: -1, reviewCount: -1, _id: -1 } },
};
module.exports.SORTS = SORTS;

function priceParam(v) {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n >= 0 && n <= 10000000 ? n : null;
}

const RATINGS = [3, 4, 4.5];
module.exports.RATINGS = RATINGS;

module.exports.index = async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    const category = CATEGORIES.includes(req.query.category) ? req.query.category : "";
    const sort = SORTS[req.query.sort] ? req.query.sort : "newest";
    const minRating = RATINGS.includes(Number(req.query.minRating)) ? Number(req.query.minRating) : null;
    let minPrice = priceParam(req.query.minPrice);
    let maxPrice = priceParam(req.query.maxPrice);
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
    const page = Math.max(1, Math.min(500, parseInt(req.query.page, 10) || 1));

    // Everything except category, so the sidebar can show a count per category.
    const filter = {};
    if (q) {
        const rx = new RegExp(escapeRegex(q), "i");
        filter.$or = [{ title: rx }, { location: rx }, { country: rx }];
    }
    if (minPrice !== null || maxPrice !== null) {
        filter.price = {};
        if (minPrice !== null) filter.price.$gte = minPrice;
        if (maxPrice !== null) filter.price.$lte = maxPrice;
    }
    const inCategory = category ? [{ $match: { category } }] : [];

    const [result] = await Listing.aggregate([
        { $match: filter },
        { $lookup: { from: "reviews", localField: "reviews", foreignField: "_id", as: "_r" } },
        {
            $project: {
                title: 1, price: 1, location: 1, country: 1, image: 1, category: 1,
                avgRating: { $avg: "$_r.rating" },
                reviewCount: { $size: "$_r" },
            },
        },
        ...(minRating !== null ? [{ $match: { avgRating: { $gte: minRating } } }] : []),
        {
            $facet: {
                counts: [{ $group: { _id: "$category", n: { $sum: 1 } } }],
                total: [...inCategory, { $count: "n" }],
                results: [...inCategory, { $sort: SORTS[sort].spec }, { $skip: (page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }],
            },
        },
    ]);
    const allListings = result.results;
    const total = result.total.length ? result.total[0].n : 0;
    const categoryCounts = Object.fromEntries(result.counts.map((c) => [c._id || "", c.n]));
    const allCount = result.counts.reduce((a, c) => a + c.n, 0);

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page > totalPages) {
        const params = new URLSearchParams();
        for (const [k, v] of Object.entries({ q, category, sort: sort === "newest" ? "" : sort, minPrice, maxPrice, minRating })) {
            if (v !== "" && v !== null) params.set(k, v);
        }
        if (totalPages > 1) params.set("page", totalPages);
        const str = params.toString();
        return res.redirect("/listings" + (str ? "?" + str : ""));
    }

    res.render("listings/index.ejs", {
        allListings,
        q,
        category,
        sort,
        sorts: SORTS,
        ratings: RATINGS,
        minRating,
        minPrice,
        maxPrice,
        page,
        totalPages,
        total,
        categoryCounts,
        allCount,
        title: q ? `Stays matching “${q}”` : "Stays",
    });
};

module.exports.renderNewForm = (req, res) => {
    res.render("listings/new.ejs", { title: "Create a listing", categories: CATEGORIES });
};

module.exports.showListing = async (req, res) => {
    const { id } = req.params;
    const listing = await Listing.findById(id)
        .populate({ path: "reviews", options: { sort: { createdAt: -1 } }, populate: { path: "author", select: "username avatar" } })
        .populate("owner", "username avatar createdAt");
    if (!listing) {
        req.flash("error", "That listing doesn't exist anymore.");
        return res.redirect("/listings");
    }
    const ratings = listing.reviews.map((r) => r.rating).filter(Boolean);
    const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
    // Count of reviews per star value, 5 down to 1, for the rating breakdown.
    const distribution = [5, 4, 3, 2, 1].map((star) => ({ star, count: ratings.filter((r) => r === star).length }));
    res.render("listings/show.ejs", { listing, avgRating, distribution, title: listing.title });
};

module.exports.createListing = async (req, res) => {
    if (!req.file) throw new ExpressError(400, "Add a photo of your place.");
    const image = await uploadBuffer(req.file, { folder: "listings" });
    const newListing = new Listing(req.body.listing);
    newListing.owner = req.user._id;
    newListing.image = image;
    await newListing.save();
    req.flash("success", "Your listing is live.");
    res.redirect(`/listings/${newListing._id}`);
};

module.exports.renderEditForm = async (req, res) => {
    const listing = res.locals.listing;
    let originalImageUrl = (listing.image && listing.image.url) || "";
    if (originalImageUrl.includes("res.cloudinary.com")) {
        originalImageUrl = originalImageUrl.replace("/upload", "/upload/w_500,c_fill,ar_4:3");
    }
    res.render("listings/edit.ejs", { listing, originalImageUrl, title: `Edit ${listing.title}`, categories: CATEGORIES });
};

module.exports.updateListing = async (req, res) => {
    const listing = res.locals.listing;
    const { title, description, price, location, country, category } = req.body.listing;
    Object.assign(listing, { title, description, price, location, country, category: category || "" });

    if (req.file) {
        const oldImage = { url: listing.image?.url, filename: listing.image?.filename };
        listing.image = await uploadBuffer(req.file, { folder: "listings" });
        await listing.save();
        await destroyImage(oldImage);
    } else {
        await listing.save();
    }
    req.flash("success", "Listing updated.");
    res.redirect(`/listings/${listing._id}`);
};

module.exports.destroyListing = async (req, res) => {
    const { id } = req.params;
    const deleted = await Listing.findByIdAndDelete(id);
    if (deleted) await destroyImage(deleted.image);
    req.flash("success", "Listing deleted.");
    res.redirect("/listings");
};
