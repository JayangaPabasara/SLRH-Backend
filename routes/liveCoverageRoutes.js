import express from "express";
import authMiddleware from "../middleware/authMiddleWare.js";
import {
  addBlog,
  addStream,
  deleteLiveCoverage,
  editLiveCoverage,
  fetchAllLiveCoverage,
  fetchLiveCoverageById,
} from "../controllers/liveContentController.js";

const liveCoverageRoutes = express.Router();

liveCoverageRoutes.post("/add-blog", authMiddleware, addBlog);
liveCoverageRoutes.post("/add-stream", authMiddleware, addStream);
liveCoverageRoutes.get("/fetch", authMiddleware, fetchAllLiveCoverage);
liveCoverageRoutes.get("/fetch/:id", authMiddleware, fetchLiveCoverageById);
liveCoverageRoutes.put("/edit/:id", authMiddleware, editLiveCoverage);
liveCoverageRoutes.delete("/delete/:id", authMiddleware, deleteLiveCoverage);

export default liveCoverageRoutes;
