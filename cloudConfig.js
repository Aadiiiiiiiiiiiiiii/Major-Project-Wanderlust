const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const path = require("path");
const ExpressError = require("./utils/ExpressError.js");

cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.CLOUD_API_KEY,
    api_secret: process.env.CLOUD_API_SECRET
});

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: 'wanderlust_DEV',
      allowedFormats: ["png", "jpg", "jpeg"],
    },
  });

  const fileFilter = (req, file, cb) => {
    const allowedMimeTypes = ["image/png", "image/jpeg"];
    const allowedExtensions = [".png", ".jpg", ".jpeg"];
    const fileExtension = path.extname(file.originalname).toLowerCase();

    if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(fileExtension)) {
      return cb(null, true);
    }

    cb(new ExpressError(400, "Only png, jpg, and jpeg images are allowed."));
  };

  module.exports = {
    cloudinary,
    storage,
    fileFilter,
  };
