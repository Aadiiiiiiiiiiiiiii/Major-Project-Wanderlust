const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require("./reviews.js");

const listingSchema = new Schema(
    {
        title: {
            type: String,
            required: true,
        },
        description: String,
        image: {
            url: String,
            filename: String,
        },
        price: Number,
        location: String,
        country: String,
        category: {
            type: String,
            enum: [
                "trending", "rooms", "iconic-cities", "mountains", "castles", "pools",
                "camping", "farms", "arctic", "domes", "boats", "",
            ],
            default: "",
        },
        reviews: [
            {
                type: Schema.Types.ObjectId,
                ref: "Review",
            },
        ],
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
    },
    { timestamps: true }
);

listingSchema.index({ category: 1 });
listingSchema.index({ owner: 1 });

listingSchema.post("findOneAndDelete", async (listing) => {
    if (listing) {
        await Review.deleteMany({ _id: { $in: listing.reviews } });
    }
});

const Listing = mongoose.model("Listing", listingSchema);
module.exports = Listing;
