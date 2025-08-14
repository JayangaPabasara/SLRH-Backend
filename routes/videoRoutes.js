import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  addVideo,
  deleteVideo,
  editVideo,
  fetchAllVideos,
  fetchVideoById,
} from "../controllers/videoController.js";

const videoRoutes = express.Router();

videoRoutes.post("/add", authMiddleware, addVideo);
videoRoutes.get("/fetch", authMiddleware, fetchAllVideos);
videoRoutes.get("/fetch/:id", authMiddleware, fetchVideoById);
videoRoutes.put("/edit/:id", authMiddleware, editVideo);
videoRoutes.delete("/delete/:id", authMiddleware, deleteVideo);

export default videoRoutes;
