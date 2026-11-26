const Listing = require("../models/listing");
const ExpressError = require("../utils/ExpressError.js");
const { uploadBuffer, destroyImage } = require("../cloudConfig.js");
const { CATEGORIES } = require("../schema.js");

const PAGE_SIZE = 24;

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports.index = async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    const category = CATEGORIES.includes(req.query.category) ? req.query.category : "";
    const page = Math.max(1, Math.min(500, parseInt(req.query.page, 10) || 1));

    const filter = {};
    if (q) {
        const rx = new RegExp(escapeRegex(q), "i");
        filter.$or = [{ title: rx }, { location: rx }, { country: rx }];
    }
    if (category) filter.category = category;

    const [allListings, total] = await Promise.all([
        Listing.find(filter)
            .select("title price location country image category")
            .sort({ _id: -1 })
            .skip((page - 1) * PAGE_SIZE)
            .limit(PAGE_SIZE)
            .lean(),
        Listing.countDocuments(filter),
    ]);

    res.render("listings/index.ejs", {
        allListings,
        q,
        category,
        page,
        totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
        total,
        title: q ? `Stays matching “${q}”` : "Find your next stay",
    });
};

module.exports.renderNewForm = (req, res) => {
    res.render("listings/new.ejs", { title: "List your place", categories: CATEGORIES });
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
    res.render("listings/show.ejs", { listing, avgRating, title: listing.title });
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
