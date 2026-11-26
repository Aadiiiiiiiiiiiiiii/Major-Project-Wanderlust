// Runs the app against a throwaway in-memory MongoDB, seeded with the sample listings
// and two test accounts. Nothing touches your real database.
//   npm run dev:memory
const { MongoMemoryServer } = require("mongodb-memory-server");

(async () => {
    const mongod = await MongoMemoryServer.create();
    process.env.MONGO_URL = mongod.getUri("wanderlust");
    process.env.NODE_ENV = process.env.NODE_ENV || "development";
    require("dotenv").config({ quiet: true });

    const mongoose = require("mongoose");
    const crypto = require("crypto");
    const User = require("../models/user.js");
    const Listing = require("../models/listing.js");
    const { data } = require("../init/data.js");

    await mongoose.connect(process.env.MONGO_URL);

    // A modern bcrypt account…
    const host = new User({ username: "testhost", email: "testhost@example.test" });
    await host.setPassword("Test#Host2026!");
    await host.save();

    // …and a legacy account hashed the way passport-local-mongoose did it, with a weak
    // password, to exercise the migration path and the "update your password" prompt.
    const salt = crypto.randomBytes(32).toString("hex");
    const hash = crypto.pbkdf2Sync("1234", salt, 25000, 512, "sha256").toString("hex");
    await User.collection.insertOne({ username: "legacy", email: "legacy@example.test", salt, hash, __v: 0 });

    const cats = ["trending", "rooms", "iconic-cities", "mountains", "castles", "pools", "camping", "farms", "arctic", "domes", "boats"];
    await Listing.insertMany(data.map((d, i) => ({ ...d, owner: host._id, category: cats[i % cats.length] })));
    console.log(`[dev-memory] Seeded ${data.length} listings. Users: testhost / legacy`);

    process.env.START_SERVER = "1";
    require("../app.js");

    const stop = async () => { await mongoose.disconnect(); await mongod.stop(); process.exit(0); };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
})();
