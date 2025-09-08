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

//Hero section controls
// Get all news and blogs (PUBLIC)
const getAllNewsAndBlogsPublic = async (req, res) => {
  try {
    const entries = await NewsAndBlog.find({
      adminApproval: { $ne: false },
    }).sort({ createdAt: -1 });

    res.json({
      message: "Entries fetched successfully.",
      entries,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch entries.",
      error: error.message,
    });
  }
};

// Get latest news/blog entries (PUBLIC)
const getLatestNews = async (req, res) => {
  try {
    const latestEntries = await NewsAndBlog.find({
      type: "News",
    })
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();

    if (!latestEntries || latestEntries.length === 0) {
      return res.status(404).json({
        message: "No news or blog entries found",
        entries: [],
      });
    }

    // return as entries array
    res.json({
      message: "Latest entries fetched successfully.",
      entries: latestEntries,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch latest entries.",
      error: error.message,
    });
  }
};

// Get single entry (PUBLIC)
const getSingleEntryPublic = async (req, res) => {
  try {
    const entry = await NewsAndBlog.findOne({
      _id: req.params.id,
      adminApproval: { $ne: false },
    }).populate({
      path: "comments.userId",
      model: "Fan",
      select: "fullName profilePicture email",
    });

    if (!entry) {
      return res.status(404).json({ message: "Entry not found." });
    }

    res.json({
      message: "Entry fetched successfully.",
      entry,
    });
  } catch (error) {
    console.error("getSingleEntryPublic error:", error);
    res.status(500).json({
      message: "Failed to fetch entry.",
      error: error.message,
    });
  }
};

// Return only approved blogs (public)
const getPublicBlogs = async (req, res) => {
  try {
    const blogs = await NewsAndBlog.find({
      type: "Blog",
      adminApproval: true,
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ message: "Public blogs fetched.", blogs });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch blogs.", error: error.message });
  }
};

// Return only news items (public)
const getPublicNews = async (req, res) => {
  try {
    const news = await NewsAndBlog.find({
      type: "News",
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ message: "Public news fetched.", news });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch news.", error: error.message });
  }
};

// Add a comment to a blog (public route)
const addCommentPublic = async (req, res) => {
  try {
    const entryId = req.params.id;
    const { comment, userId: bodyUserId } = req.body;

    if (!comment || !comment.trim()) {
      return res.status(400).json({ message: "Comment text is required." });
    }

    const entry = await NewsAndBlog.findById(entryId);
    if (!entry) return res.status(404).json({ message: "Entry not found." });

    if (entry.type !== "Blog") {
      return res
        .status(400)
        .json({ message: "Comments are allowed only on Blogs." });
    }

    // prefer authenticated user if present
    const userId = req.user && req.user._id ? req.user._id : bodyUserId;

    if (!userId) {
      return res
        .status(400)
        .json({ message: "User ID is required to comment." });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid userId." });
    }

    const newComment = {
      userId,
      comment: comment.trim(),
      timestamp: new Date(),
    };

    entry.comments.push(newComment);
    await entry.save();

    // return the entry with populated comment user info
    const populated = await NewsAndBlog.findById(entry._id).populate({
      path: "comments.userId",
      model: "Fan",
      select: "fullName profilePicture email",
    });

    res.status(201).json({
      message: "Comment added.",
      entry: populated,
    });
  } catch (error) {
    console.error("addCommentPublic error:", error);
    res
      .status(500)
      .json({ message: "Failed to add comment.", error: error.message });
  }
};

// Subscribe endpoint (public)
const subscribePublic = async (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email) return res.status(400).json({ message: "Email is required." });

    // Avoid duplicates
    const exists = await Subscriber.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.json({ message: "Already subscribed.", subscriber: exists });
    }

    const subscriber = new Subscriber({
      email: email.toLowerCase(),
      name: name || undefined,
    });
    await subscriber.save();

    // send confirmation email (optional)
    try {
      await sendEmail({
        to: email,
        subject: "Subscribed to News & Insights",
        text: `You've successfully subscribed to News & Insights from Sri Lankan Racing.`,
      });
    } catch (mailErr) {
      console.warn("subscribePublic: failed to send email:", mailErr.message);
    }

    res.status(201).json({ message: "Subscribed successfully.", subscriber });
  } catch (error) {
    console.error("subscribePublic error:", error);
    res
      .status(500)
      .json({ message: "Failed to subscribe.", error: error.message });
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
  getLatestNews,
  getAllNewsAndBlogsPublic,
  getSingleEntryPublic,
  getPublicBlogs,
  getPublicNews,
  addCommentPublic,
  subscribePublic,
};
