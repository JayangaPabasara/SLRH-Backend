import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  addVideo,
  deleteVideo,
  editVideo,
  fetchAllVideos,
  fetchPublicVideoById,
  fetchPublicVideos,
  fetchVideoById,
  toggleVideoHighlight,
} from "../controllers/videoController.js";

const videoRoutes = express.Router();

videoRoutes.post("/add", authMiddleware, addVideo);
videoRoutes.get("/fetch", authMiddleware, fetchAllVideos);
videoRoutes.get("/fetch/:id", authMiddleware, fetchVideoById);
videoRoutes.put("/edit/:id", authMiddleware, editVideo);
videoRoutes.delete("/delete/:id", authMiddleware, deleteVideo);

// Public route to fetch public videos
videoRoutes.get("/public", fetchPublicVideos);
videoRoutes.get("/public/:id", fetchPublicVideoById);

// Toggle highlight status
videoRoutes.put("/toggle-highlight/:id", authMiddleware, toggleVideoHighlight);

export default videoRoutes;
