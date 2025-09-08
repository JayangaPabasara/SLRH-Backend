import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  addBlog,
  addStream,
  deleteLiveCoverage,
  editLiveCoverage,
  fetchAllLiveCoverage,
  fetchLiveCoverageById,
  fetchPublicLiveBlogs,
  fetchPublicStreams,
} from "../controllers/liveContentController.js";

const liveCoverageRoutes = express.Router();

liveCoverageRoutes.post("/add-blog", authMiddleware, addBlog);
liveCoverageRoutes.post("/add-stream", authMiddleware, addStream);
liveCoverageRoutes.get("/fetch", authMiddleware, fetchAllLiveCoverage);
liveCoverageRoutes.get("/fetch/:id", authMiddleware, fetchLiveCoverageById);
liveCoverageRoutes.put("/edit/:id", authMiddleware, editLiveCoverage);
liveCoverageRoutes.delete("/delete/:id", authMiddleware, deleteLiveCoverage);

// Public blogs endpoint
liveCoverageRoutes.get("/fetch/public/blog", fetchPublicLiveBlogs);

// Public streams endpoint
liveCoverageRoutes.get("/fetch/public/stream", fetchPublicStreams);

export default liveCoverageRoutes;
