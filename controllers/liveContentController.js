import LiveCoverage from "../models/liveCoverage.js";
import Race from "../models/race.js";

// Add a live stream
const addStream = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }
    const streamData = { ...req.body, type: "Stream" };
    const stream = new LiveCoverage(streamData);
    await stream.save();
    res.status(201).json({
      message: "Stream Added Successfully.",
      data: stream,
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to create stream", error: error.message });
  }
};

// Add a live blog
const addBlog = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Only Admins can add blogs.",
      });
    }

    // Check if slug already exists
    const existingBlog = await LiveCoverage.findOne({ slug: req.body.slug });
    if (existingBlog) {
      return res.status(409).json({
        message: "Slug already exists. Please choose a different slug.",
      });
    }

    const blogData = {
      ...req.body,
      type: "Blog",
      adminApproval: true,
    };

    const blog = new LiveCoverage(blogData);
    await blog.save();

    res.status(201).json({
      message: "Blog Added Successfully.",
      data: blog,
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to create blog", error: error.message });
  }
};

// Fetch all Streams or Blogs
const fetchAllLiveCoverage = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }
    const { type } = req.query;
    const query = type ? { type } : {};
    const results = await LiveCoverage.find(query).sort({ scheduledStart: -1 });
    res.status(200).json({
      message: "Fetched successfully.",
      data: results,
    });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch data", error: error.message });
  }
};

// Fetch a live Blog or Stream By Id
const fetchLiveCoverageById = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }
    const item = await LiveCoverage.findById(req.params.id);
    if (!item) return res.status(404).json({ message: "Not found" });
    res.status(200).json({
      message: "Fetched item successfully.",
      data: item,
    });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch item", error: error.message });
  }
};

// Edit a Stream or Blog
const editLiveCoverage = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }
    const updatedItem = await LiveCoverage.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!updatedItem) return res.status(404).json({ message: "Not found" });
    res.status(200).json({
      message: "Updated successfully",
      data: updatedItem,
    });
  } catch (error) {
    res.status(400).json({ message: "Failed to update", error: error.message });
  }
};

// Delete a Stream or Blog
const deleteLiveCoverage = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }
    const deletedItem = await LiveCoverage.findByIdAndDelete(req.params.id);
    if (!deletedItem) return res.status(404).json({ message: "Not found" });
    res
      .status(200)
      .json({ message: "Deleted successfully", data: deletedItem });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete", error: error.message });
  }
};

// Fetch public blogs
const fetchPublicLiveBlogs = async (req, res) => {
  try {
    const blogs = await LiveCoverage.find({
      type: "Blog",
      adminApproval: true,
      privacy: "Public",
    }).sort({ createdAt: -1 });

    res.status(200).json({
      message: "Fetched public blogs successfully.",
      data: blogs,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch public blogs",
      error: error.message,
    });
  }
};

// Fetch public streams
const fetchPublicStreams = async (req, res) => {
  try {
    const streams = await Race.find({
      "liveCoverage.privacy": "Public",
    }).sort({ "liveCoverage.scheduledDateTime": -1 });

    res.status(200).json({
      message: "Fetched public streams successfully.",
      data: streams,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch public streams",
      error: error.message,
    });
  }
};

export {
  addBlog,
  addStream,
  editLiveCoverage,
  fetchAllLiveCoverage,
  fetchLiveCoverageById,
  deleteLiveCoverage,
  fetchPublicLiveBlogs,
  fetchPublicStreams,
};
