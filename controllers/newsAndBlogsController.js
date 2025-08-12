import NewsAndBlog from "../models/newsAndBlogs.js";

const createNewsOrBlog = async (req, res) => {
  try {
    // Check if the user is an admin or reporter
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Reporter")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Reporters only.",
      });
    }

    const {
      type,
      title,
      header,
      description,
      bannerImage,
      bannerVideo,
      tags,
      author,
    } = req.body;

    if (type === "Blog" && !author) {
      return res.status(400).json({ message: "Author is required for Blogs." });
    }

    const newEntry = new NewsAndBlog({
      type,
      title,
      header,
      description,
      bannerImage,
      bannerVideo,
      tags,
      author: type === "Blog" ? author : undefined,
      adminApproval: type === "Blog" ? false : undefined,
    });

    await newEntry.save();
    res.status(201).json({ message: "Entry created successfully.", newEntry });
  } catch (error) {
    res.status(500).json({ message: "Failed to create entry.", error });
  }
};

const getAllNewsAndBlogs = async (req, res) => {
  try {
    // Check if the user is an admin or reporter
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Reporter")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Reporters only.",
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
    // Check if the user is an admin or reporter
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Reporter")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Reporters only.",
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
    // Check if the user is an admin or reporter
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Reporter")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Reporters only.",
      });
    }

    const {
      title,
      header,
      description,
      bannerImage,
      bannerVideo,
      tags,
      author,
    } = req.body;

    const entry = await NewsAndBlog.findById(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found." });

    if (entry.type === "Blog" && author) {
      entry.author = author;
    }

    entry.title = title || entry.title;
    entry.header = header || entry.header;
    entry.description = description || entry.description;
    entry.bannerImage = bannerImage || entry.bannerImage;
    entry.bannerVideo = bannerVideo || entry.bannerVideo;
    entry.tags = tags || entry.tags;

    await entry.save();
    res.json({ message: "Entry updated successfully.", entry });
  } catch (error) {
    res.status(500).json({ message: "Failed to update entry.", error });
  }
};

const deleteNewsOrBlog = async (req, res) => {
  try {
    // Check if the user is an admin or reporter
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Reporter")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Reporters only.",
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
    // Check if the user is an admin or reporter
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Reporter")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Reporters only.",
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
