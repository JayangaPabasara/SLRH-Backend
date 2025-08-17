import express from "express";
import {
  createNewsOrBlog,
  getAllNewsAndBlogs,
  getSingleEntry,
  updateNewsOrBlog,
  deleteNewsOrBlog,
  approveBlog,
  getApprovedBlogs,
} from "../controllers/newsAndBlogsController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const newsAndBlogsRouter = express.Router();

newsAndBlogsRouter.post("/", authMiddleware, upload.single("bannerImage") ,createNewsOrBlog);
newsAndBlogsRouter.get("/", authMiddleware, getAllNewsAndBlogs);
newsAndBlogsRouter.get("/approved/blogs", authMiddleware, getApprovedBlogs);
newsAndBlogsRouter.get("/:id", authMiddleware, getSingleEntry);
newsAndBlogsRouter.put("/:id", authMiddleware, upload.single("bannerImage"), updateNewsOrBlog);
newsAndBlogsRouter.delete("/:id", authMiddleware, deleteNewsOrBlog);
newsAndBlogsRouter.put("/approve/:id", authMiddleware, approveBlog);

export default newsAndBlogsRouter;
