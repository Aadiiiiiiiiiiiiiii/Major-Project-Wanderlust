const cloudinary = require("cloudinary").v2;
const multer = require("multer");
const path = require("path");
const ExpressError = require("./utils/ExpressError.js");

cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.CLOUD_API_KEY,
    api_secret: process.env.CLOUD_API_SECRET,
    secure: true,
});

const BASE_FOLDER = "wanderlust_DEV";
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const allowedMimeTypes = ["image/png", "image/jpeg", "image/webp"];
const allowedExtensions = [".png", ".jpg", ".jpeg", ".webp"];

const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
        return cb(null, true);
    }
    cb(new ExpressError(400, "Upload a PNG, JPG or WebP image."));
};

// Files are held in memory, their real type is checked from the bytes, and only then
// are they streamed to Cloudinary. Nothing reaches Cloudinary for a rejected request.
const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter,
    limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 20 },
});

function sniffImageType(buf) {
    if (!buf || buf.length < 12) return null;
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
    return null;
}

function uploadBuffer(file, { folder = "", transformation } = {}) {
    if (!sniffImageType(file.buffer)) {
        return Promise.reject(new ExpressError(400, "That file isn't a valid PNG, JPG or WebP image."));
    }
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: folder ? `${BASE_FOLDER}/${folder}` : BASE_FOLDER,
                resource_type: "image",
                allowed_formats: ["png", "jpg", "jpeg", "webp"],
                transformation,
            },
            (err, result) => {
                if (err) return reject(new ExpressError(502, "The image couldn't be uploaded. Try again in a moment."));
                resolve({ url: result.secure_url, filename: result.public_id });
            }
        );
        stream.end(file.buffer);
    });
}

// Deletes an image we previously uploaded. Seed images (not hosted on Cloudinary) are ignored.
async function destroyImage(image) {
    if (!image || !image.filename || !image.url || !image.url.includes("res.cloudinary.com")) return;
    try {
        await cloudinary.uploader.destroy(image.filename);
    } catch (err) {
        console.error("Cloudinary destroy failed", err.message);
    }
}

module.exports = { cloudinary, upload, uploadBuffer, destroyImage, MAX_FILE_BYTES };
