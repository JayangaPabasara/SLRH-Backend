import Video from "../models/video.js";

// Add a video
const addVideo = async (req, res) => {
  try {
    // Check if the user is an admin or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Editors only.",
      });
    }
    const videoData = req.body;
    const video = new Video(videoData);
    await video.save();
    res.status(201).json({
      message: "Video Added Successfully.",
      data: video,
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to create video", error: error.message });
  }
};

// Fetch all videos
const fetchAllVideos = async (req, res) => {
  try {
    // Check if the user is an admin or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Editors only.",
      });
    }
    const videos = await Video.find().sort({ createdAt: -1 });
    res.status(200).json({
      message: "Videos fetched successfully.",
      data: videos,
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to fetch videos", error: error.message });
  }
};

// Fetch a single video by ID
const fetchVideoById = async (req, res) => {
  try {
    // Check if the user is an admin or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Editors only.",
      });
    }
    const videoId = req.params.id;
    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(404).json({
        message: "Video not found.",
      });
    }
    res.status(200).json({
      message: "Video fetched successfully.",
      data: video,
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to fetch video", error: error.message });
  }
};

// Edit a video
const editVideo = async (req, res) => {
  try {
    // Check if the user is an admin or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Editors only.",
      });
    }
    const videoId = req.params.id;
    const updatedData = req.body;
    const video = await Video.findByIdAndUpdate(videoId, updatedData, {
      new: true,
    });
    if (!video) {
      return res.status(404).json({
        message: "Video not found.",
      });
    }
    res.status(200).json({
      message: "Video updated successfully.",
      data: video,
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to update video", error: error.message });
  }
};

// Delete a video
const deleteVideo = async (req, res) => {
  try {
    // Check if the user is an admin or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Editors only.",
      });
    }
    const videoId = req.params.id;
    const video = await Video.findByIdAndDelete(videoId);
    if (!video) {
      return res.status(404).json({
        message: "Video not found.",
      });
    }
    res.status(200).json({
      message: "Video deleted successfully.",
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to delete video", error: error.message });
  }
};

// Toggle video highlight status
const toggleVideoHighlight = async (req, res) => {
  try {
    // Check if the user is an admin or editor
    if (
      !req.user ||
      (req.user.role !== "Admin" && req.user.role !== "Editor")
    ) {
      return res.status(403).json({
        message: "Access denied. Admins and Editors only.",
      });
    }

    const videoId = req.params.id;
    const video = await Video.findById(videoId);

    if (!video) {
      return res.status(404).json({
        message: "Video not found.",
      });
    }

    video.isHighlight = !video.isHighlight;
    await video.save();

    res.status(200).json({
      message: `Video highlight status ${
        video.isHighlight ? "enabled" : "disabled"
      }`,
      data: video,
    });
  } catch (error) {
    res.status(400).json({
      message: "Failed to toggle video highlight",
      error: error.message,
    });
  }
};

// Fetch public video by ID
const fetchPublicVideoById = async (req, res) => {
  try {
    const videoId = req.params.id;
    const video = await Video.findOne({ _id: videoId, visibility: "Public" });
    if (!video) {
      return res.status(404).json({
        message: "Video not found.",
      });
    }
    res.status(200).json({
      message: "Video fetched successfully.",
      data: video,
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to fetch video", error: error.message });
  }
};

// Fetch public videos
const fetchPublicVideos = async (req, res) => {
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
        { videoCreator: new RegExp(search, "i") },
        { tags: { $in: [new RegExp(search, "i")] } },
      ];
    }

    const skip = (page - 1) * parseInt(limit);

    const videos = await Video.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Video.countDocuments(filter);

    res.status(200).json({
      message: "Public videos fetched successfully.",
      data: videos,
      meta: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res
      .status(400)
      .json({ message: "Failed to fetch public videos", error: error.message });
  }
};

export {
  addVideo,
  fetchAllVideos,
  fetchVideoById,
  editVideo,
  deleteVideo,
  toggleVideoHighlight,
  fetchPublicVideoById,
  fetchPublicVideos,
};
