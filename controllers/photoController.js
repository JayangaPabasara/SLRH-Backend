import { v4 as uuidv4 } from "uuid";
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import s3 from "../utils/s3.js";
import Photo from "../models/photo.js";
import sharp from "sharp";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL = "https://d1e47042byy34l.cloudfront.net";

// Upload Photo Gallery
const uploadGallery = async (req, res) => {
  const { title, description, category, tags, visibility, highlight } =
    req.body;

  try {
    // Check if the user is an admin or photo grapher or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Photographer" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Photographers or Editors only.",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No pictures uploaded" });
    }

    const picturePromises = req.files.map(async (file) => {
      const filename = `${uuidv4()}_${file.originalname.replace(/\s+/g, "_")}`;
      const optimizedImageBuffer = await sharp(file.buffer)
        .resize(1280)
        .jpeg({ quality: 80 })
        .toBuffer();

      const params = {
        Bucket: BUCKET_NAME,
        Key: filename,
        Body: optimizedImageBuffer,
        ContentType: "image/jpeg",
      };

      const command = new PutObjectCommand(params);
      await s3.send(command);

      return {
        url: `${CDN_URL}/${filename}`,
        filename,
        uploadedAt: new Date(),
      };
    });

    const pictures = await Promise.all(picturePromises);

    const newGallery = await Photo.create({
      title,
      description,
      category,
      highlight: highlight === "true",
      tags: tags ? tags.split(",").map((tag) => tag.trim()) : [],
      visibility: visibility || "Public",
      pictures,
    });

    res.status(201).json(newGallery);
  } catch (err) {
    console.error("Upload Error:", err);
    res.status(500).json({ error: "Upload failed", details: err.message });
  }
};

// Add a Single Photo to Existing Gallery
const addSinglePhotoToGallery = async (req, res) => {
  try {
    const { galleryId } = req.params;

    // Check if the user is an admin or photo grapher or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Photographer" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Photographers or Editors only.",
      });
    }

    // Check if gallery exists
    const gallery = await Photo.findById(galleryId);
    if (!gallery) {
      return res.status(404).json({ error: "Gallery not found" });
    }

    // Check if file exists
    if (!req.file) {
      return res.status(400).json({ error: "No image uploaded" });
    }

    // Generate filename and optimize
    const filename = `${uuidv4()}_${req.file.originalname.replace(
      /\s+/g,
      "_"
    )}`;
    const optimizedImageBuffer = await sharp(req.file.buffer)
      .resize(1280)
      .jpeg({ quality: 80 })
      .toBuffer();

    // Upload to S3
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: filename,
        Body: optimizedImageBuffer,
        ContentType: "image/jpeg",
      })
    );

    // Create new picture object
    const newPicture = {
      url: `${CDN_URL}/${filename}`,
      filename,
      uploadedAt: new Date(),
      highlight: false,
    };

    // Add picture to gallery
    gallery.pictures.push(newPicture);
    await gallery.save();

    res.status(200).json({
      message: "Image added successfully",
      updatedGallery: gallery,
      newImage: newPicture,
    });
  } catch (err) {
    console.error("Add Single Photo Error:", err);
    res.status(500).json({
      error: "Failed to add image",
      details: err.message,
    });
  }
};

// Get All Galleries
const getAllGalleries = async (req, res) => {
  try {
    // Check if the user is an admin or photo grapher or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Photographer" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Photographers or Editors only.",
      });
    }

    const galleries = await Photo.find().sort({ createdAt: -1 });
    res.json(galleries);
  } catch (err) {
    console.error("Fetch Error:", err);
    res
      .status(500)
      .json({ error: "Failed to fetch galleries", details: err.message });
  }
};

// Delete Gallery & S3 Images
const deleteGallery = async (req, res) => {
  try {
    // Check if the user is an admin or photo grapher or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Photographer" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Photographers or Editors only.",
      });
    }

    const gallery = await Photo.findById(req.params.id);
    if (!gallery) return res.status(404).json({ error: "Gallery not found" });

    const deletePromises = gallery.pictures.map(async (pic) => {
      const command = new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: pic.filename,
      });
      return s3.send(command);
    });

    await Promise.all(deletePromises);
    await Photo.findByIdAndDelete(req.params.id);

    res.json({ message: "Gallery and images deleted successfully" });
  } catch (err) {
    console.error("Delete Error:", err);
    res.status(500).json({ error: "Delete failed", details: err.message });
  }
};

// Delete Individual Image from Gallery
const deleteImageFromGallery = async (req, res) => {
  try {
    const { galleryId, filename } = req.params;

    // Fetch the gallery
    const gallery = await Photo.findById(galleryId);
    if (!gallery) return res.status(404).json({ error: "Gallery not found" });

    // Check if the filename exists in the gallery
    const imageExists = gallery.pictures.find(
      (img) => img.filename === filename
    );
    if (!imageExists)
      return res.status(404).json({ error: "Image not found in this gallery" });

    // Remove from S3
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: filename,
    });
    await s3.send(command);

    // Remove from MongoDB document
    gallery.pictures = gallery.pictures.filter(
      (img) => img.filename !== filename
    );
    await gallery.save();

    res.json({ message: "Image deleted successfully" });
  } catch (err) {
    console.error("Image Deletion Error:", err);
    res
      .status(500)
      .json({ error: "Failed to delete image", details: err.message });
  }
};

// Update Gallery
const updateGallery = async (req, res) => {
  try {
    // Check if the user is an admin or photo grapher or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Photographer" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Photographers or Editors only.",
      });
    }

    const { title, description, category, tags, visibility, highlight } =
      req.body;

    const updatedGallery = await Photo.findByIdAndUpdate(
      req.params.id,
      {
        title,
        description,
        category,
        highlight: highlight === "true",
        tags: tags ? tags.split(",").map((tag) => tag.trim()) : [],
        visibility: visibility || "Public",
      },
      { new: true }
    );

    if (!updatedGallery)
      return res.status(404).json({ error: "Gallery not found" });

    res.json(updatedGallery);
  } catch (err) {
    console.error("Update Error:", err);
    res.status(500).json({ error: "Update failed", details: err.message });
  }
};

// Replace Individual Image in Gallery
const replaceImageInGallery = async (req, res) => {
  try {
    const { galleryId, filename } = req.params;

    const gallery = await Photo.findById(galleryId);
    if (!gallery) return res.status(404).json({ error: "Gallery not found" });

    const imageIndex = gallery.pictures.findIndex(
      (img) => img.filename === filename
    );
    if (imageIndex === -1)
      return res.status(404).json({ error: "Image not found in this gallery" });

    if (!req.file)
      return res.status(400).json({ error: "No replacement image provided" });

    // Delete old image from S3
    await s3.send(
      new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: filename,
      })
    );

    // Upload new image
    const newFilename = `${uuidv4()}_${req.file.originalname.replace(
      /\s+/g,
      "_"
    )}`;
    const optimizedImageBuffer = await sharp(req.file.buffer)
      .resize(1280)
      .jpeg({ quality: 80 })
      .toBuffer();

    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: newFilename,
        Body: optimizedImageBuffer,
        ContentType: "image/jpeg",
      })
    );

    // Replace in gallery
    gallery.pictures[imageIndex] = {
      url: `${CDN_URL}/${newFilename}`,
      filename: newFilename,
      uploadedAt: new Date(),
    };

    await gallery.save();

    res.json({
      message: "Image replaced successfully",
      updatedImage: gallery.pictures[imageIndex],
    });
  } catch (err) {
    console.error("Replace Image Error:", err);
    res
      .status(500)
      .json({ error: "Image replacement failed", details: err.message });
  }
};

// Public functions
// Get Public Galleries (for front-end)
const getPublicGalleries = async (req, res) => {
  try {
    const { category, search, limit = 20, page = 1 } = req.query;

    const filter = { visibility: "Public" };

    if (category) {
      filter.category = new RegExp(category, "i");
    }

    if (search) {
      filter.$or = [
        { title: new RegExp(search, "i") },
        { description: new RegExp(search, "i") },
        { tags: { $in: [new RegExp(search, "i")] } },
      ];
    }

    const skip = (page - 1) * parseInt(limit);

    const galleries = await Photo.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Photo.countDocuments(filter);

    res.json({
      data: galleries,
      meta: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) {
    console.error("Fetch Public Galleries Error:", err);
    res
      .status(500)
      .json({ error: "Failed to fetch galleries", details: err.message });
  }
};

// Get Highlight Photos
const getHighlightPhotos = async (req, res) => {
  try {
    const galleries = await Photo.find({ visibility: "Public" }).sort({
      createdAt: -1,
    });

    const highlightPhotos = [];
    galleries.forEach((gallery) => {
      gallery.pictures.forEach((picture) => {
        if (picture.highlight) {
          highlightPhotos.push({
            ...picture.toObject(),
            galleryId: gallery._id,
            galleryTitle: gallery.title,
            category: gallery.category,
          });
        }
      });
    });

    res.json({ data: highlightPhotos });
  } catch (err) {
    console.error("Fetch Highlight Photos Error:", err);
    res
      .status(500)
      .json({
        error: "Failed to fetch highlight photos",
        details: err.message,
      });
  }
};

// Toggle Picture Highlight Status
const togglePictureHighlight = async (req, res) => {
  try {
    const { galleryId, filename } = req.params;

    // Check permissions
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Photographer" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Photographers or Editors only.",
      });
    }

    const gallery = await Photo.findById(galleryId);
    if (!gallery) {
      return res.status(404).json({ error: "Gallery not found" });
    }

    const pictureIndex = gallery.pictures.findIndex(
      (pic) => pic.filename === filename
    );
    if (pictureIndex === -1) {
      return res.status(404).json({ error: "Picture not found in gallery" });
    }

    // Toggle highlight status
    gallery.pictures[pictureIndex].highlight =
      !gallery.pictures[pictureIndex].highlight;
    await gallery.save();

    res.json({
      message: `Picture highlight status ${
        gallery.pictures[pictureIndex].highlight ? "enabled" : "disabled"
      }`,
      picture: gallery.pictures[pictureIndex],
    });
  } catch (err) {
    console.error("Toggle Picture Highlight Error:", err);
    res
      .status(500)
      .json({
        error: "Failed to toggle highlight status",
        details: err.message,
      });
  }
};

export {
  uploadGallery,
  addSinglePhotoToGallery,
  getAllGalleries,
  deleteGallery,
  updateGallery,
  deleteImageFromGallery,
  replaceImageInGallery,
  togglePictureHighlight,
  getPublicGalleries,
  getHighlightPhotos,
};
