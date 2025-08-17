import { PutObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";
import sharp from "sharp";
import NewsAndBlog from "../models/newsAndBlogs.js";
import s3 from "../utils/s3.js";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL = "https://d1e47042byy34l.cloudfront.net";

const createNewsOrBlog = async (req, res) => {
  try {
    // Role check
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Reporter" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Reporters or Editors only.",
      });
    }

    const { type, title, header, description, bannerVideo, tags, author } =
      req.body;

    if (type === "Blog" && !author) {
      return res.status(400).json({ message: "Author is required for Blogs." });
    }

    let bannerImageUrl = null;

    // If banner photo uploaded, process and upload to S3
    if (req.file) {
      const file = req.file;

      // Create unique filename
      const filename = `${uuidv4()}_${file.originalname.replace(/\s+/g, "_")}`;

      // Optimize image using sharp (resize width to 1280 px)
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

      bannerImageUrl = `${CDN_URL}/${filename}`;
    }

    const newEntry = new NewsAndBlog({
      type,
      title,
      header,
      description,
      bannerImage: bannerImageUrl,
      tags: tags ? tags.split(",").map((tag) => tag.trim()) : [],
      author: type === "Blog" ? author : undefined,
      adminApproval: type === "Blog" ? false : undefined,
    });

    await newEntry.save();
    res.status(201).json({ message: "Entry created successfully.", newEntry });
  } catch (error) {
    console.error("createNewsOrBlog Error:", error);
    res
      .status(500)
      .json({ message: "Failed to create entry.", error: error.message });
  }
};

const getAllNewsAndBlogs = async (req, res) => {
  try {
    // Check if the user is an admin or reporter or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Reporter" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Reporters or Editors only.",
      });
    }

    const entries = await NewsAndBlog.find().sort({ createdAt: -1 });
    res.json({ message: "Entries fetched successfully.", entries });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch entries.", error });
  }
};

const getSingleEntry = async (req, res) => {
  try {
    // Check if the user is an admin or reporter or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Reporter" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Reporters or Editors only.",
      });
    }

    const entry = await NewsAndBlog.findById(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found." });
    res.json({ message: "Entry fetched successfully.", entry });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch entry.", error });
  }
};

const updateNewsOrBlog = async (req, res) => {
  try {
    // Role check
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Reporter" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Reporters or Editors only.",
      });
    }

    const { title, header, description, tags, author } = req.body;

    const entry = await NewsAndBlog.findById(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found." });

    // If banner photo uploaded, replace existing one
    if (req.file) {
      const file = req.file;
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

      entry.bannerImage = `${CDN_URL}/${filename}`;
    }

    if (entry.type === "Blog" && author) {
      entry.author = author;
    }

    entry.title = title || entry.title;
    entry.header = header || entry.header;
    entry.description = description || entry.description;
    entry.tags = tags ? tags.split(",").map((tag) => tag.trim()) : entry.tags;

    await entry.save();
    res.json({ message: "Entry updated successfully.", entry });
  } catch (error) {
    console.error("updateNewsOrBlog Error:", error);
    res
      .status(500)
      .json({ message: "Failed to update entry.", error: error.message });
  }
};

const deleteNewsOrBlog = async (req, res) => {
  try {
    // Check if the user is an admin or reporter or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Reporter" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Reporters or Editors only.",
      });
    }

    const entry = await NewsAndBlog.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found." });
    res.json({ message: "Entry deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete entry.", error });
  }
};

const approveBlog = async (req, res) => {
  try {
    // Check if the user is an admin
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const blog = await NewsAndBlog.findById(req.params.id);

    if (!blog || blog.type !== "Blog") {
      return res.status(404).json({ message: "Blog not found." });
    }

    blog.adminApproval = true;
    await blog.save();

    res.json({ message: "Blog approved successfully.", blog });
  } catch (error) {
    res.status(500).json({ message: "Failed to approve blog.", error });
  }
};

const getApprovedBlogs = async (req, res) => {
  try {
    // Check if the user is an admin or reporter or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" &&
        req.user.role !== "Reporter" &&
        req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins or Reporters or Editors only.",
      });
    }

    const blogs = await NewsAndBlog.find({
      type: "Blog",
      adminApproval: true,
    }).sort({ createdAt: -1 });

    if (blogs.length === 0) {
      return res.status(404).json({ message: "No approved blogs found." });
    }

    res.json({ message: "Approved blogs fetched successfully.", blogs });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch blogs.", error });
  }
};

export {
  createNewsOrBlog,
  getAllNewsAndBlogs,
  getSingleEntry,
  updateNewsOrBlog,
  deleteNewsOrBlog,
  approveBlog,
  getApprovedBlogs,
};
